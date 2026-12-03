from django.contrib.auth import authenticate, get_user_model
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError
from django.db import transaction
from rest_framework import status
# ^ later improvement change status codes to be more explicit
from rest_framework.authtoken.models import Token
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response

from .models import Account, Player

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
