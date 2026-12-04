from django.urls import path
from . import views

urlpatterns = [
    path("auth/register/", views.register),
    path("auth/login/", views.login),
    path("auth/logout/", views.logout),
    path("auth/me/", views.me),

    path("games/", views.games),

    path("results/", views.results),

    path("me/stats/", views.my_stats),
    path("me/results/", views.my_results),
    path("me/missed/", views.my_missed),

    path("leaderboard/", views.leaderboard),

    path("players/", views.players_search),

    path("groups/", views.groups),
]