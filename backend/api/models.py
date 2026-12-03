# This is an auto-generated Django model module.
# You'll have to do the following manually to clean this up:
#   * Rearrange models' order
#   * Make sure each model has one field with primary_key=True
#   * Make sure each ForeignKey and OneToOneField has `on_delete` set to the desired behavior
#   * Remove `managed = False` lines if you wish to allow Django to create, modify, and delete the table
# Feel free to rename the models, but don't rename db_table values or field names.
from django.db import models
from django.db.models.functions import Now
from django.conf import settings
class Player(models.Model):
    player_id = models.AutoField(primary_key=True)
    username = models.TextField(unique=True)
    email = models.TextField(unique=True)
    date_joined = models.DateField(db_default=Now())

    class Meta:
        managed = False
        db_table = 'player'


class Game(models.Model):
    game_id = models.AutoField(primary_key=True)
    name = models.TextField(unique=True)
    url = models.TextField()
    score_label = models.TextField()
    scoring_type = models.BooleanField()

    class Meta:
        managed = False
        db_table = 'game'


class Puzzle(models.Model):
    puzzle_id = models.AutoField(primary_key=True)
    game = models.ForeignKey(Game, models.DO_NOTHING)
    puzzle_number = models.IntegerField()
    puzzle_date = models.DateField()

    class Meta:
        managed = False
        db_table = 'puzzle'
        unique_together = (('game', 'puzzle_number'), ('game', 'puzzle_date'),)


class Result(models.Model):
    result_id = models.AutoField(primary_key=True)
    player = models.ForeignKey(Player, models.DO_NOTHING)
    puzzle = models.ForeignKey(Puzzle, models.DO_NOTHING)
    completed = models.BooleanField()
    score = models.IntegerField(blank=True, null=True)
    raw_share_text = models.TextField()
    time_logged = models.DateTimeField(db_default=Now())

    class Meta:
        managed = False
        db_table = 'result'
        unique_together = (('player', 'puzzle'),)


class PlayerGroup(models.Model):
    group_id = models.AutoField(primary_key=True)
    name = models.TextField(unique=True)
    creator = models.ForeignKey(Player, models.DO_NOTHING)
    date_created = models.DateField(db_default=Now())

    class Meta:
        managed = False
        db_table = 'player_group'


class MemberOf(models.Model):
    pk = models.CompositePrimaryKey('player_id', 'group_id')
    player = models.ForeignKey(Player, models.DO_NOTHING)
    group = models.ForeignKey(PlayerGroup, models.DO_NOTHING)
    role = models.TextField()
    joined_on = models.DateField(db_default=Now())

    class Meta:
        managed = False
        db_table = 'member_of'


class Tracks(models.Model):
    pk = models.CompositePrimaryKey('player_id', 'game_id')
    player = models.ForeignKey(Player, models.DO_NOTHING)
    game = models.ForeignKey(Game, models.DO_NOTHING)
    date_added = models.DateField(db_default=Now())

    class Meta:
        managed = False
        db_table = 'tracks'


class Features(models.Model):
    pk = models.CompositePrimaryKey('group_id', 'game_id')
    group = models.ForeignKey(PlayerGroup, models.DO_NOTHING)
    game = models.ForeignKey(Game, models.DO_NOTHING)
    date_added = models.DateField(db_default=Now())

    class Meta:
        managed = False
        db_table = 'features'


class FriendsWith(models.Model):
    pk = models.CompositePrimaryKey('requester_id', 'addressee_id')
    requester = models.ForeignKey(Player, models.DO_NOTHING)
    addressee = models.ForeignKey(Player, models.DO_NOTHING, related_name='friendswith_addressee_set')
    status = models.TextField()
    since = models.DateField(blank=True, null=True)

    # A unique constraint could not be introspected.
    class Meta:
        managed = False
        db_table = 'friends_with'

class Account(models.Model):
    user = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='account')
    player = models.OneToOneField(Player, on_delete=models.PROTECT, related_name='account')