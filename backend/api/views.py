from django.contrib.auth import authenticate, get_user_model
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError
from django.db import transaction, IntegrityError
from rest_framework import status
# ^ later improvement change status codes to be more explicit
from rest_framework.authtoken.models import Token
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response

from .models import Account, Player, Game, Puzzle, Result
from .parsers import PARSERS

User = get_user_model()

def player_json(player):
    return {
        "player_id": player.player_id,
        "username": player.username,
        "email": player.email,
        "date_joined": player.date_joined,
    }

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
        username = request.data.get("username"),
        password = request.data.get("password"),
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

    # 3. Parse the share text.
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
