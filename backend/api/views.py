from datetime import date, timedelta

from django.contrib.auth import authenticate, get_user_model
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError
from django.db import IntegrityError, connection, transaction
from django.db.models import Q
from django.utils import timezone

from rest_framework import status
# ^ later improvement change status codes to be more explicit
from rest_framework.authtoken.models import Token
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response

from .models import Account, FriendsWith, Game, MemberOf, Player, PlayerGroup, Puzzle, Result
from .parsers import PARSERS

User = get_user_model()


def player_json(player):
    return {
        "player_id": player.player_id,
        "username": player.username,
        "email": player.email,
        "date_joined": player.date_joined,
    }


def get_game_or_error(request):
    name = request.query_params.get("game")
    if not name:
        return None, Response({"error": "Add ?game=<name> to the URL."}, status=400)
    try:
        return Game.objects.get(name=name), None
    except Game.DoesNotExist:
        return None, Response({"error": "Unknown game."}, status=404)


def get_date_param(request, name, default):
    value = request.query_params.get(name)
    if not value:
        return default, None
    try:
        return date.fromisoformat(value), None
    except ValueError:
        return None, Response({"error": f"{name} must be YYYY-MM-DD."}, status=400)


def get_membership(player, group_id):
    """Returns (group, my_role), or (None, None) if the group doesn't exist or I'm not in it."""
    m = (MemberOf.objects
         .select_related("group")
         .filter(player=player, group_id=group_id)
         .first())
    return (m.group, m.role) if m else (None, None)


@api_view(["POST"])
@permission_classes([AllowAny])
def register(request):
    username = (request.data.get("username") or "").strip()
    email = (request.data.get("email") or "").strip()
    password = request.data.get("password") or ""

    if not username or not email or not password:
        return Response({"error": "Username, email and password are required."}, status=400)
    if Player.objects.filter(username=username).exists() or User.objects.filter(username=username).exists():
        return Response({"error": "Username already taken."}, status=409)
    if Player.objects.filter(email=email).exists():
        return Response({"error": "Email already in use."}, status=409)
    try:
        validate_password(password, User(username=username, email=email))
    except ValidationError as e:
        return Response({"error": " ".join(e.messages)}, status=400)

    with transaction.atomic():
        player = Player.objects.create(username=username, email=email)
        user = User.objects.create_user(username=username, email=email, password=password)
        Account.objects.create(user=user, player=player)
        token = Token.objects.create(user=user)

    player.refresh_from_db()
    return Response({"token": token.key, "player": player_json(player)}, status=201)


@api_view(["POST"])
@permission_classes([AllowAny])
def login(request):
    user = authenticate(
        username=request.data.get("username"),
        password=request.data.get("password"),
    )
    if user is None:
        return Response({"error": "Wrong username or password."}, status=401)
    if not hasattr(user, "account"):
        return Response({"error": "No player linked to this account."}, status=403)

    token, _ = Token.objects.get_or_create(user=user)
    return Response({"token": token.key, "player": player_json(user.account.player)}, status=200)


@api_view(["POST"])
def logout(request):
    request.auth.delete()
    return Response(status=204)


@api_view(["GET"])
def me(request):
    if not hasattr(request.user, "account"):
        return Response({"error": "No player linked to this account."}, status=403)
    return Response(player_json(request.user.account.player))


@api_view(["GET"])
@permission_classes([AllowAny])
def games(request):
    return Response([
        {
            "game_id": g.game_id,
            "name": g.name,
            "url": g.url,
            "score_label": g.score_label,
            "higher_is_better": g.scoring_type,
        }
        for g in Game.objects.order_by("name")
    ])


@api_view(["POST"])
def results(request):
    # 1. Who is logging this?
    if not hasattr(request.user, "account"):
        return Response({"error": "No player linked to this account."}, status=403)
    player = request.user.account.player

    # 2. Which game?
    game_name = request.data.get("game")
    share_text = request.data.get("share_text") or ""

    parser = PARSERS.get(game_name)
    if parser is None:
        return Response({"error": "Unsupported game."}, status=400)
    try:
        game = Game.objects.get(name=game_name)
    except Game.DoesNotExist:
        return Response({"error": "Unsupported game."}, status=400)

    # 3. Parse the share text
    try:
        parsed = parser(share_text)
    except ValueError as e:
        return Response({"error": str(e)}, status=400)

    # 4. Find or create the puzzle
    puzzle, _ = Puzzle.objects.get_or_create(
        game=game,
        puzzle_number=parsed["puzzle_number"],
        defaults={"puzzle_date": parsed["puzzle_date"]},
    )

    # 5. Save the result (one per player per puzzle)
    if Result.objects.filter(player=player, puzzle=puzzle).exists():
        return Response({"error": "Already logged. One result per puzzle."}, status=409)
    try:
        with transaction.atomic():
            result = Result.objects.create(
                player=player,
                puzzle=puzzle,
                completed=parsed["completed"],
                score=parsed["score"],
                raw_share_text=share_text,
            )
    except IntegrityError:
        return Response({"error": "Already logged. One result per puzzle."}, status=409)

    # 6. Reply with what was saved
    return Response({
        "result_id": result.result_id,
        "game": game.name,
        "puzzle_number": puzzle.puzzle_number,
        "puzzle_date": puzzle.puzzle_date,
        "completed": result.completed,
        "score": result.score,
        "time_logged": result.time_logged,
    }, status=201)


@api_view(["GET"])
def my_stats(request):
    if not hasattr(request.user, "account"):
        return Response({"error": "No player linked to this account."}, status=403)
    player = request.user.account.player

    game, error = get_game_or_error(request)
    if error:
        return error
    today, error = get_date_param(request, "today", timezone.localdate())
    if error:
        return error

    with connection.cursor() as cur:
        cur.execute("""
            SELECT COUNT(*),
                   AVG(r.completed::int),
                   AVG(r.score),
                   MAX(r.score) FILTER (WHERE r.completed),
                   MIN(r.score) FILTER (WHERE r.completed)
            FROM result r
            JOIN puzzle pz USING (puzzle_id)
            WHERE r.player_id = %s AND pz.game_id = %s
        """, [player.player_id, game.game_id])
        played, completion, avg_score, max_score, min_score = cur.fetchone()

        cur.execute("""
            WITH days AS (
                SELECT pz.puzzle_date AS d
                FROM result r JOIN puzzle pz USING (puzzle_id)
                WHERE r.player_id = %s AND pz.game_id = %s AND r.completed
            ),
            runs AS (
                SELECT d, d - (ROW_NUMBER() OVER (ORDER BY d))::int AS grp
                FROM days
            ),
            streaks AS (
                SELECT COUNT(*) AS len, MAX(d) AS last_day
                FROM runs GROUP BY grp
            )
            SELECT COALESCE(MAX(len), 0),
                   COALESCE(MAX(len) FILTER (WHERE last_day >= %s), 0)
            FROM streaks
        """, [player.player_id, game.game_id, today - timedelta(days=1)])
        longest_streak, current_streak = cur.fetchone()

    best = max_score if game.scoring_type else min_score

    return Response({
        "game": game.name,
        "days_played": played,
        "completion_rate": round(float(completion), 2) if completion is not None else None,
        "current_streak": current_streak,
        "longest_streak": longest_streak,
        "average_score": round(float(avg_score), 1) if avg_score is not None else None,
        "best_score": best,
    })


@api_view(["GET"])
def my_results(request):
    if not hasattr(request.user, "account"):
        return Response({"error": "No player linked to this account."}, status=403)
    player = request.user.account.player

    results = (Result.objects
               .filter(player=player)
               .select_related("puzzle__game")
               .order_by("-puzzle__puzzle_date", "puzzle__game__name"))

    game_name = request.query_params.get("game")
    if game_name:
        if not Game.objects.filter(name=game_name).exists():
            return Response({"error": "Unknown game."}, status=404)
        results = results.filter(puzzle__game__name=game_name)

    return Response([
        {
            "result_id": r.result_id,
            "game": r.puzzle.game.name,
            "puzzle_number": r.puzzle.puzzle_number,
            "puzzle_date": r.puzzle.puzzle_date,
            "completed": r.completed,
            "score": r.score,
            "time_logged": r.time_logged,
        }
        for r in results
    ])


def get_scope(request, player_col):
    if request.query_params.get("scope") == "global":
        return "", [], None
    try:
        group_id = int(request.query_params.get("group_id", ""))
    except ValueError:
        return None, None, Response({"error": "Add ?group_id=<id> or ?scope=global to the URL."}, status=400)
    group, _ = get_membership(request.user.account.player, group_id)
    if group is None:
        return None, None, Response({"error": "Group not found."}, status=404)
    return f"JOIN member_of m ON m.player_id = {player_col} AND m.group_id = %s", [group.group_id], None


@api_view(["GET"])
def leaderboard_results(request):
    """Every logged result by members of one of my groups, so the frontend can rank them itself."""
    if not hasattr(request.user, "account"):
        return Response({"error": "No player linked to this account."}, status=403)

    member_join, params, error = get_scope(request, "r.player_id")
    if error:
        return error

    with connection.cursor() as cur:
        cur.execute(f"""
            SELECT p.username, g.name, pz.puzzle_date, r.completed, r.score
            FROM result r
            JOIN puzzle pz   USING (puzzle_id)
            JOIN game g      USING (game_id)
            JOIN player p    USING (player_id)
            {member_join}
            WHERE g.name IN ('Wordle', 'Connections', 'Krillion')
            ORDER BY pz.puzzle_date, p.username
        """, params)
        return Response([
            {"username": username, "game": game, "puzzle_date": puzzle_date,
             "completed": completed, "score": score}
            for username, game, puzzle_date, completed, score in cur.fetchall()
        ])


@api_view(["GET"])
def leaderboard_ranking(request):
    if not hasattr(request.user, "account"):
        return Response({"error": "No player linked to this account."}, status=403)
    game, error = get_game_or_error(request)
    if error:
        return error
    end, error = get_date_param(request, "to", timezone.localdate())
    if error:
        return error
    start, error = get_date_param(request, "from", date.min)
    if error:
        return error
    member_join, scope_params, error = get_scope(request, "r.player_id")
    if error:
        return error

    with connection.cursor() as cur:
        cur.execute(f"""
            WITH per_player AS (
                SELECT p.username,
                       AVG(r.score) FILTER (WHERE r.completed) AS avg_score,
                       COUNT(*) FILTER (WHERE r.completed)     AS solved,
                       COUNT(*)                                AS played
                FROM result r
                JOIN puzzle pz USING (puzzle_id)
                JOIN player p  USING (player_id)
                {member_join}
                WHERE pz.game_id = %s AND pz.puzzle_date BETWEEN %s AND %s
                GROUP BY p.username
            )
            SELECT CASE WHEN pp.avg_score IS NULL THEN NULL
                        ELSE RANK() OVER (ORDER BY pp.avg_score IS NULL,
                                                   CASE WHEN g.scoring_type THEN -pp.avg_score
                                                        ELSE pp.avg_score END)
                   END AS rank,
                   pp.username, pp.avg_score, pp.solved, pp.played
            FROM per_player pp
            JOIN game g ON g.game_id = %s
            ORDER BY pp.avg_score IS NULL,
                     CASE WHEN g.scoring_type THEN -pp.avg_score ELSE pp.avg_score END,
                     pp.username
        """, scope_params + [game.game_id, start, end, game.game_id])
        return Response([
            {"rank": rank, "username": username,
             "score": float(score) if score is not None else None,
             "solved": solved, "played": played}
            for rank, username, score, solved, played in cur.fetchall()
        ])


@api_view(["GET"])
def leaderboard_perfect(request):
    if not hasattr(request.user, "account"):
        return Response({"error": "No player linked to this account."}, status=403)
    today = timezone.localdate()
    end, error = get_date_param(request, "to", today - timedelta(days=1))
    if error:
        return error
    start, error = get_date_param(request, "from", end - timedelta(days=6))
    if error:
        return error
    if start > end:
        return Response({"error": "from must be on or before to."}, status=400)
    member_join, scope_params, error = get_scope(request, "p.player_id")
    if error:
        return error

    with connection.cursor() as cur:
        cur.execute(f"""
            SELECT g.name, p.username, COUNT(*) AS solved
            FROM player p
            {member_join}
            JOIN result r  ON r.player_id = p.player_id AND r.completed
            JOIN puzzle pz ON pz.puzzle_id = r.puzzle_id
            JOIN game g    ON g.game_id = pz.game_id
            WHERE g.name IN ('Wordle', 'Connections', 'Krillion')
              AND pz.puzzle_date BETWEEN %s AND %s
              AND NOT EXISTS (
                  SELECT 1
                  FROM puzzle pz2
                  WHERE pz2.game_id = g.game_id
                    AND pz2.puzzle_date BETWEEN %s AND %s
                    AND NOT EXISTS (
                        SELECT 1
                        FROM result r2
                        WHERE r2.player_id = p.player_id
                          AND r2.puzzle_id = pz2.puzzle_id
                          AND r2.completed))
            GROUP BY g.name, p.username
            ORDER BY g.name, p.username
        """, scope_params + [start, end, start, end])
        rows = cur.fetchall()

    return Response({
        "from": start,
        "to": end,
        "players": [{"game": game, "username": username, "solved": solved}
                    for game, username, solved in rows],
    })


@api_view(["GET"])
def players_search(request):
    query = (request.query_params.get("search") or "").strip()
    if not query:
        return Response({"error": "Add ?search=<text> to the URL."}, status=400)

    me_id = request.user.account.player.player_id if hasattr(request.user, "account") else None
    players = (Player.objects
               .filter(username__icontains=query)
               .exclude(player_id=me_id)
               .order_by("username")[:20])

    return Response([{"player_id": p.player_id, "username": p.username} for p in players])


@api_view(["GET", "POST"])
def groups(request):
    if not hasattr(request.user, "account"):
        return Response({"error": "No player linked to this account."}, status=403)
    player = request.user.account.player

    if request.method == "GET":
        with connection.cursor() as cur:
            cur.execute("""
                SELECT g.group_id, g.name, m.role,
                       (SELECT COUNT(*) FROM member_of m2
                        WHERE m2.group_id = g.group_id) AS member_count
                FROM member_of m
                JOIN player_group g ON g.group_id = m.group_id
                WHERE m.player_id = %s
                ORDER BY g.name
            """, [player.player_id])
            return Response([
                {"group_id": group_id, "name": name, "role": role, "member_count": member_count}
                for group_id, name, role, member_count in cur.fetchall()
            ])

    # POST: create a group, with me as admin
    name = (request.data.get("name") or "").strip()
    if not name:
        return Response({"error": "Group name is required."}, status=400)
    if PlayerGroup.objects.filter(name=name).exists():
        return Response({"error": "Group name already taken."}, status=409)

    try:
        with transaction.atomic():
            group = PlayerGroup.objects.create(name=name, creator=player)
            MemberOf.objects.create(player=player, group=group, role="admin")
    except IntegrityError:
        return Response({"error": "Group name already taken."}, status=409)

    group.refresh_from_db()
    return Response({
        "group_id": group.group_id,
        "name": group.name,
        "role": "admin",
        "date_created": group.date_created,
    }, status=201)


@api_view(["GET", "PATCH", "DELETE"])
def group_detail(request, group_id):
    if not hasattr(request.user, "account"):
        return Response({"error": "No player linked to this account."}, status=403)
    group, my_role = get_membership(request.user.account.player, group_id)
    if group is None:
        return Response({"error": "Group not found."}, status=404)

    if request.method == "PATCH":
        if my_role != "admin":
            return Response({"error": "Only the group admin can rename the group."}, status=403)
        name = (request.data.get("name") or "").strip()
        if not name:
            return Response({"error": "Group name is required."}, status=400)
        if name == group.name:
            return Response({"group_id": group.group_id, "name": group.name})
        if PlayerGroup.objects.filter(name=name).exclude(group_id=group.group_id).exists():
            return Response({"error": "Group name already taken."}, status=409)
        try:
            with connection.cursor() as cur:
                cur.execute("UPDATE player_group SET name = %s WHERE group_id = %s", [name, group.group_id])
        except IntegrityError:
            return Response({"error": "Group name already taken."}, status=409)
        return Response({"group_id": group.group_id, "name": name})

    if request.method == "DELETE":
        if my_role != "admin":
            return Response({"error": "Only the group admin can delete the group."}, status=403)
        try:
            with transaction.atomic(), connection.cursor() as cur:
                cur.execute("DELETE FROM features WHERE group_id = %s", [group.group_id])
                cur.execute("DELETE FROM member_of WHERE group_id = %s AND player_id = %s",
                            [group.group_id, request.user.account.player.player_id])
                cur.execute("DELETE FROM player_group WHERE group_id = %s", [group.group_id])
        except IntegrityError:
            return Response({"error": "This group still has members. Remove them before deleting the group."},
                            status=409)
        return Response(status=204)

    members = (MemberOf.objects
               .filter(group=group)
               .select_related("player")
               .order_by("role", "player__username"))
    return Response({
        "group_id": group.group_id,
        "name": group.name,
        "date_created": group.date_created,
        "my_role": my_role,
        "members": [
            {"player_id": m.player.player_id, "username": m.player.username,
             "role": m.role, "joined_on": m.joined_on}
            for m in members
        ],
    })


@api_view(["POST"])
def group_add_member(request, group_id):
    if not hasattr(request.user, "account"):
        return Response({"error": "No player linked to this account."}, status=403)
    group, my_role = get_membership(request.user.account.player, group_id)
    if group is None:
        return Response({"error": "Group not found."}, status=404)
    if my_role != "admin":
        return Response({"error": "Only the group admin can add members."}, status=403)

    try:
        new_player = Player.objects.get(player_id=request.data.get("player_id"))
    except (Player.DoesNotExist, ValueError, TypeError):
        return Response({"error": "Player not found."}, status=404)

    if MemberOf.objects.filter(group=group, player=new_player).exists():
        return Response({"error": "Already a member."}, status=409)

    me = request.user.account.player
    is_friend = FriendsWith.objects.filter(
        Q(requester=me, addressee=new_player) | Q(requester=new_player, addressee=me),
        status="accepted",
    ).exists()
    if not is_friend:
        return Response({"error": "You can only add friends to your group."}, status=403)

    MemberOf.objects.create(player=new_player, group=group, role="member")
    return Response({"player_id": new_player.player_id,
                     "username": new_player.username, "role": "member"}, status=201)


@api_view(["DELETE"])
def group_remove_member(request, group_id, player_id):
    if not hasattr(request.user, "account"):
        return Response({"error": "No player linked to this account."}, status=403)
    me = request.user.account.player
    group, my_role = get_membership(me, group_id)
    if group is None:
        return Response({"error": "Group not found."}, status=404)
    if my_role != "admin":
        return Response({"error": "Only the group admin can remove members."}, status=403)
    if player_id == me.player_id:
        return Response({"error": "You can't remove yourself. Delete the group instead."}, status=400)

    with connection.cursor() as cur:
        cur.execute("DELETE FROM member_of WHERE group_id = %s AND player_id = %s", [group.group_id, player_id])
        if cur.rowcount == 0:
            return Response({"error": "That player isn't in this group."}, status=404)
    return Response(status=204)


@api_view(["GET"])
def friends(request):
    if not hasattr(request.user, "account"):
        return Response({"error": "No player linked to this account."}, status=403)
    me = request.user.account.player.player_id

    with connection.cursor() as cur:
        cur.execute("""
            SELECT p.player_id, p.username, f.since
            FROM friends_with f
            JOIN player p ON p.player_id = CASE WHEN f.requester_id = %s
                                                THEN f.addressee_id
                                                ELSE f.requester_id END
            WHERE f.status = 'accepted'
              AND %s IN (f.requester_id, f.addressee_id)
            ORDER BY p.username
        """, [me, me])
        return Response([
            {"player_id": pid, "username": username, "since": since}
            for pid, username, since in cur.fetchall()
        ])


@api_view(["GET", "POST"])
def friend_requests(request):
    if not hasattr(request.user, "account"):
        return Response({"error": "No player linked to this account."}, status=403)
    me = request.user.account.player

    if request.method == "GET":
        incoming = (FriendsWith.objects
                    .filter(addressee=me, status="pending")
                    .select_related("requester")
                    .order_by("requester__username"))
        outgoing = (FriendsWith.objects
                    .filter(requester=me, status="pending")
                    .select_related("addressee")
                    .order_by("addressee__username"))
        return Response({
            "incoming": [{"player_id": f.requester.player_id, "username": f.requester.username}
                         for f in incoming],
            "outgoing": [{"player_id": f.addressee.player_id, "username": f.addressee.username}
                         for f in outgoing],
        })

    # POST: send a request
    try:
        other = Player.objects.get(player_id=request.data.get("player_id"))
    except (Player.DoesNotExist, ValueError, TypeError):
        return Response({"error": "Player not found."}, status=404)
    if other.player_id == me.player_id:
        return Response({"error": "You can't friend yourself."}, status=400)

    existing = FriendsWith.objects.filter(
        Q(requester=me, addressee=other) | Q(requester=other, addressee=me)
    ).first()
    if existing:
        if existing.status == "accepted":
            msg = "Already friends."
        elif existing.requester_id == other.player_id:
            msg = "They already sent you a request. Accept it instead."
        else:
            msg = "Request already sent."
        return Response({"error": msg}, status=409)

    try:
        FriendsWith.objects.create(requester=me, addressee=other, status="pending")
    except IntegrityError:
        return Response({"error": "Friend request already exists."}, status=409)

    return Response({"player_id": other.player_id, "username": other.username,
                     "status": "pending"}, status=201)


@api_view(["POST"])
def friend_accept(request, player_id):
    if not hasattr(request.user, "account"):
        return Response({"error": "No player linked to this account."}, status=403)
    me = request.user.account.player

    updated = (FriendsWith.objects
               .filter(requester_id=player_id, addressee=me, status="pending")
               .update(status="accepted", since=timezone.localdate()))
    if not updated:
        return Response({"error": "No pending request from that player."}, status=404)
    return Response({"player_id": player_id, "status": "accepted"})


@api_view(["POST"])
def friend_decline(request, player_id):
    if not hasattr(request.user, "account"):
        return Response({"error": "No player linked to this account."}, status=403)
    me = request.user.account.player

    deleted, _ = (FriendsWith.objects
                  .filter(requester_id=player_id, addressee=me, status="pending")
                  .delete())
    if not deleted:
        return Response({"error": "No pending request from that player."}, status=404)
    return Response(status=204)