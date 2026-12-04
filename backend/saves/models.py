from django.conf import settings
from django.db import models

from game.models import ContentVersion, GameItem, Location


class Playthrough(models.Model):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="playthroughs")
    content_version = models.ForeignKey(ContentVersion, on_delete=models.PROTECT, related_name="playthroughs")
    started_at = models.DateTimeField(auto_now_add=True)
    completed_at = models.DateTimeField(null=True, blank=True)
    ending = models.ForeignKey("achievements.EndingDefinition", null=True, blank=True, on_delete=models.PROTECT, related_name="playthroughs")
    route = models.CharField(max_length=40, blank=True)
    reported_stats = models.JSONField(default=dict)
    client_reported = models.BooleanField(default=True)

    class Meta:
        ordering = ("-started_at",)


class GameSave(models.Model):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="game_saves")
    slot = models.SlugField(max_length=40, default="main")
    content_version = models.ForeignKey(ContentVersion, on_delete=models.PROTECT, related_name="saves")
    current_playthrough = models.ForeignKey(Playthrough, null=True, blank=True, on_delete=models.SET_NULL, related_name="active_saves")
    current_location = models.ForeignKey(Location, on_delete=models.PROTECT, related_name="saves")
    remaining_game_seconds = models.PositiveIntegerField(default=1800)
    money = models.PositiveIntegerField(default=0)
    story_flags = models.JSONField(default=list)
    state_json = models.JSONField(default=dict)
    schema_version = models.PositiveSmallIntegerField(default=1)
    updated_at = models.DateTimeField(auto_now=True)
    inventory = models.ManyToManyField(GameItem, through="SaveInventory", related_name="saves")

    class Meta:
        ordering = ("-updated_at",)
        constraints = [models.UniqueConstraint(fields=("user", "slot"), name="save_user_slot_uniq")]

    def __str__(self) -> str:
        return f"{self.user}:{self.slot}"


class SaveInventory(models.Model):
    save = models.ForeignKey(GameSave, on_delete=models.CASCADE, related_name="inventory_entries")
    item = models.ForeignKey(GameItem, on_delete=models.PROTECT, related_name="save_entries")
    quantity = models.PositiveSmallIntegerField(default=1)

    class Meta:
        constraints = [models.UniqueConstraint(fields=("save", "item"), name="save_inventory_item_uniq")]


class ProgressionRecord(models.Model):
    """Client-reported personal progress; not proof suitable for competitive rankings."""

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="progression_records")
    playthrough = models.ForeignKey(Playthrough, on_delete=models.CASCADE, related_name="progression_records")
    ending = models.ForeignKey("achievements.EndingDefinition", null=True, blank=True, on_delete=models.PROTECT, related_name="progression_records")
    client_reported_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ("-client_reported_at",)
