from django.urls import path
from . import views

urlpatterns = [
    path("auth/register/", views.register),
    path("auth/login/", views.login),
    path("auth/logout/", views.logout),

    path("results/", views.results),

    path("me/stats/", views.my_stats),
    path("me/results/", views.my_results),

    path("leaderboard/", views.leaderboard),
    path("leaderboard/all-games/", views.leaderboard_all_games),

    path("players/", views.players_search),

    path("groups/", views.groups),
    path("groups/<int:group_id>/", views.group_detail),
    path("groups/<int:group_id>/members/", views.group_add_member),
    path("groups/<int:group_id>/members/<int:player_id>/", views.group_remove_member),

    path("friends/", views.friends),
    path("friends/requests/", views.friend_requests),
    path("friends/requests/<int:player_id>/accept/", views.friend_accept),
    path("friends/requests/<int:player_id>/decline/", views.friend_decline),
]