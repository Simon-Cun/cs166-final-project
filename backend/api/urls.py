from django.urls import path
from . import views

urlpatterns = [
    path("auth/register/", views.register),
    path("auth/login/", views.login),
    path("auth/logout/", views.logout),
    path("auth/me/", views.me),
    path("results/", views.results),
    path("games/", views.games),
    path("me/stats/", views.my_stats),
    path("leaderboard/", views.leaderboard),
    path("me/results/", views.my_results),
    path("me/missed/", views.my_missed),
    path("players/", views.players_search),
]