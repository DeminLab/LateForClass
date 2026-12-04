from django.contrib import admin

from .models import Character, ContentVersion, GameItem, Location


@admin.register(ContentVersion)
class ContentVersionAdmin(admin.ModelAdmin):
    list_display = ("version", "is_active", "published_at", "created_at")
    list_filter = ("is_active",)
    search_fields = ("version",)


class VersionedCatalogAdmin(admin.ModelAdmin):
    list_display = ("name", "slug", "content_version", "is_active")
    list_filter = ("content_version", "is_active")
    search_fields = ("name", "slug")


admin.site.register(Character, VersionedCatalogAdmin)
admin.site.register(GameItem, VersionedCatalogAdmin)
admin.site.register(Location, VersionedCatalogAdmin)
