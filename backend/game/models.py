from django.db import models


class ContentVersion(models.Model):
    version = models.CharField(max_length=40, unique=True)
    is_active = models.BooleanField(default=False)
    published_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ("-created_at",)

    def __str__(self) -> str:
        return self.version


class Character(models.Model):
    content_version = models.ForeignKey(ContentVersion, on_delete=models.PROTECT, related_name="characters")
    slug = models.SlugField(max_length=60)
    name = models.CharField(max_length=100)
    description = models.CharField(max_length=500, blank=True)
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ("name",)
        constraints = [models.UniqueConstraint(fields=("content_version", "slug"), name="game_character_version_slug_uniq")]

    def __str__(self) -> str:
        return self.name


class GameItem(models.Model):
    content_version = models.ForeignKey(ContentVersion, on_delete=models.PROTECT, related_name="items")
    slug = models.SlugField(max_length=60)
    name = models.CharField(max_length=100)
    description = models.CharField(max_length=500, blank=True)
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ("name",)
        constraints = [models.UniqueConstraint(fields=("content_version", "slug"), name="game_item_version_slug_uniq")]

    def __str__(self) -> str:
        return self.name


class Location(models.Model):
    content_version = models.ForeignKey(ContentVersion, on_delete=models.PROTECT, related_name="locations")
    slug = models.SlugField(max_length=60)
    name = models.CharField(max_length=100)
    description = models.CharField(max_length=500, blank=True)
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ("name",)
        constraints = [models.UniqueConstraint(fields=("content_version", "slug"), name="game_location_version_slug_uniq")]

    def __str__(self) -> str:
        return self.name
