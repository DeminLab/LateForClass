from rest_framework import serializers

from achievements.models import AchievementDefinition, AchievementUnlock, EndingDefinition, PersonalStats
from game.models import Character, ContentVersion, GameItem, Location
from .models import GameSave, Playthrough, ProgressionRecord, SaveInventory


class CatalogSerializer(serializers.ModelSerializer):
    class Meta:
        fields = ("slug", "name", "description")


class CharacterSerializer(CatalogSerializer):
    class Meta(CatalogSerializer.Meta):
        model = Character


class GameItemSerializer(CatalogSerializer):
    class Meta(CatalogSerializer.Meta):
        model = GameItem


class LocationSerializer(CatalogSerializer):
    class Meta(CatalogSerializer.Meta):
        model = Location


class ContentVersionSerializer(serializers.ModelSerializer):
    class Meta:
        model = ContentVersion
        fields = ("version", "published_at")


class AchievementSerializer(serializers.ModelSerializer):
    class Meta:
        model = AchievementDefinition
        fields = ("slug", "name", "description")


class EndingSerializer(serializers.ModelSerializer):
    class Meta:
        model = EndingDefinition
        fields = ("slug", "name", "description")


class EndingSerializer(serializers.ModelSerializer):
    class Meta:
        model = EndingDefinition
        fields = ("slug", "name", "description")


class GameStateSerializer(serializers.Serializer):
    """Strict schema v1 for client-authored snapshots; never a trusted simulation result."""

    schema_version = serializers.IntegerField(min_value=1, max_value=1)
    content_version = serializers.SlugRelatedField(slug_field="version", queryset=ContentVersion.objects.filter(is_active=True))
    current_location = serializers.SlugRelatedField(slug_field="slug", queryset=Location.objects.filter(is_active=True))
    inventory = serializers.ListField(child=serializers.SlugField(max_length=60), max_length=30)
    remaining_game_seconds = serializers.IntegerField(min_value=0, max_value=1800)
    money = serializers.IntegerField(min_value=0, max_value=100_000)
    story_flags = serializers.ListField(child=serializers.SlugField(max_length=60), max_length=100)

    def to_internal_value(self, data):
        if not isinstance(data, dict):
            raise serializers.ValidationError("Ожидается JSON-объект состояния.")
        for field in ("schema_version", "remaining_game_seconds", "money"):
            if isinstance(data.get(field), bool) or not isinstance(data.get(field), int):
                raise serializers.ValidationError({field: "Ожидается целое число в JSON."})
        if not isinstance(data.get("inventory"), list) or not isinstance(data.get("story_flags"), list):
            raise serializers.ValidationError("Инвентарь и сюжетные флаги должны быть JSON-массивами.")
        expected = set(self.fields)
        received = set(data)
        errors = {}
        if extra := received - expected:
            errors["non_field_errors"] = [f"Неизвестные поля: {', '.join(sorted(extra))}."]
        if missing := expected - received:
            errors["non_field_errors"] = [f"Отсутствуют поля: {', '.join(sorted(missing))}."]
        if errors:
            raise serializers.ValidationError(errors)
        validated = super().to_internal_value(data)
        version = validated["content_version"]
        location = validated["current_location"]
        if location.content_version_id != version.id:
            raise serializers.ValidationError({"current_location": "Локация принадлежит другой версии контента."})
        item_slugs = validated["inventory"]
        if len(item_slugs) != len(set(item_slugs)):
            raise serializers.ValidationError({"inventory": "Повторяющиеся предметы запрещены."})
        found = set(GameItem.objects.filter(content_version=version, is_active=True, slug__in=item_slugs).values_list("slug", flat=True))
        if found != set(item_slugs):
            raise serializers.ValidationError({"inventory": "Список содержит неизвестные или неактивные предметы."})
        validated["state_json"] = {
            "schema_version": 1,
            "content_version": version.version,
            "current_location": location.slug,
            "inventory": item_slugs,
            "remaining_game_seconds": validated["remaining_game_seconds"],
            "money": validated["money"],
            "story_flags": sorted(set(validated["story_flags"])),
        }
        return validated


class GameSaveSerializer(serializers.ModelSerializer):
    current_location = serializers.SlugRelatedField(slug_field="slug", read_only=True)
    content_version = serializers.SlugRelatedField(slug_field="version", read_only=True)
    inventory = serializers.SlugRelatedField(many=True, slug_field="slug", read_only=True)

    class Meta:
        model = GameSave
        fields = ("slot", "content_version", "current_location", "inventory", "remaining_game_seconds", "money", "story_flags", "schema_version", "state_json", "updated_at")
        read_only_fields = fields


class FinishPlaythroughSerializer(serializers.Serializer):
    ending = serializers.SlugField(max_length=60)
    route = serializers.SlugField(max_length=40, required=False, allow_blank=True)
    stats = serializers.DictField(required=False, default=dict)
    achievements = serializers.ListField(child=serializers.SlugField(max_length=60), required=False, default=list, max_length=100)

    def validate_stats(self, value):
        allowed = {"elapsed_game_seconds", "bus_exits", "dialogues_seen"}
        if set(value) - allowed:
            raise serializers.ValidationError("Поддерживаются только личные агрегаты из схемы API.")
        if any(not isinstance(item, int) or isinstance(item, bool) or item < 0 or item > 100_000 for item in value.values()):
            raise serializers.ValidationError("Значения статистики должны быть целыми числами от 0 до 100000.")
        return value

    def validate_achievements(self, value):
        if len(value) != len(set(value)):
            raise serializers.ValidationError("Повторяющиеся достижения запрещены.")
        return value


class PlaythroughSerializer(serializers.ModelSerializer):
    content_version = serializers.SlugRelatedField(slug_field="version", read_only=True)
    ending = serializers.SlugRelatedField(slug_field="slug", read_only=True)

    class Meta:
        model = Playthrough
        fields = ("id", "content_version", "started_at", "completed_at", "ending", "route", "reported_stats", "client_reported")


class AchievementUnlockSerializer(serializers.ModelSerializer):
    achievement = AchievementSerializer(read_only=True)

    class Meta:
        model = AchievementUnlock
        fields = ("achievement", "unlocked_at", "client_reported")


class PersonalStatsSerializer(serializers.ModelSerializer):
    class Meta:
        model = PersonalStats
        fields = ("playthrough_count", "endings_seen", "achievements_unlocked", "updated_at")
        read_only_fields = fields
