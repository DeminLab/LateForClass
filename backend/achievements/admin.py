from django.contrib import admin

from .models import AchievementDefinition, AchievementUnlock, EndingDefinition, PersonalStats


@admin.register(AchievementDefinition)
@admin.register(EndingDefinition)
class ContentDefinitionAdmin(admin.ModelAdmin):
    list_display = ("name", "slug", "content_version", "is_active")
    list_filter = ("content_version", "is_active")
    search_fields = ("name", "slug")


@admin.register(AchievementUnlock)
class AchievementUnlockAdmin(admin.ModelAdmin):
    list_display = ("user", "achievement", "unlocked_at", "client_reported")
    list_filter = ("client_reported",)
    readonly_fields = ("unlocked_at",)


@admin.register(PersonalStats)
class PersonalStatsAdmin(admin.ModelAdmin):
    list_display = ("user", "playthrough_count", "achievements_unlocked", "updated_at")
    readonly_fields = ("updated_at",)
