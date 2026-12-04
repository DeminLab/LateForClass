from django.conf import settings
from django.db import models

from game.models import ContentVersion


class AchievementDefinition(models.Model):
    content_version = models.ForeignKey(ContentVersion, on_delete=models.PROTECT, related_name="achievements")
    slug = models.SlugField(max_length=60)
    name = models.CharField(max_length=120)
    description = models.CharField(max_length=500)
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ("name",)
        constraints = [models.UniqueConstraint(fields=("content_version", "slug"), name="achievement_version_slug_uniq")]

    def __str__(self) -> str:
        return self.name


class EndingDefinition(models.Model):
    content_version = models.ForeignKey(ContentVersion, on_delete=models.PROTECT, related_name="endings")
    slug = models.SlugField(max_length=60)
    name = models.CharField(max_length=120)
    description = models.CharField(max_length=500, blank=True)
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ("name",)
        constraints = [models.UniqueConstraint(fields=("content_version", "slug"), name="ending_version_slug_uniq")]

    def __str__(self) -> str:
        return self.name


class AchievementUnlock(models.Model):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="achievement_unlocks")
    achievement = models.ForeignKey(AchievementDefinition, on_delete=models.PROTECT, related_name="unlocks")
    unlocked_at = models.DateTimeField(auto_now_add=True)
    source_playthrough = models.ForeignKey("saves.Playthrough", null=True, blank=True, on_delete=models.SET_NULL, related_name="achievement_unlocks")
    client_reported = models.BooleanField(default=True)

    class Meta:
        ordering = ("-unlocked_at",)
        constraints = [models.UniqueConstraint(fields=("user", "achievement"), name="achievement_unlock_user_uniq")]


class PersonalStats(models.Model):
    user = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="personal_stats")
    playthrough_count = models.PositiveIntegerField(default=0)
    endings_seen = models.JSONField(default=list)
    achievements_unlocked = models.PositiveIntegerField(default=0)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name_plural = "personal stats"
