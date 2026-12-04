from django.contrib.auth import authenticate, get_user_model, login, logout
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import transaction
from django.http import HttpResponse
from django.utils import timezone
from django.utils.decorators import method_decorator
from django.views.decorators.csrf import csrf_protect, ensure_csrf_cookie
from drf_spectacular.utils import extend_schema, OpenApiResponse, inline_serializer
from rest_framework import generics, permissions, serializers, status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.exceptions import NotFound, ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView

from achievements.models import AchievementDefinition, AchievementUnlock, EndingDefinition, PersonalStats
from game.models import Character, ContentVersion, GameItem, Location
from saves.models import GameSave, Playthrough, ProgressionRecord, SaveInventory
from saves.serializers import (
    AchievementSerializer,
    AchievementUnlockSerializer,
    CharacterSerializer,
    ContentVersionSerializer,
    FinishPlaythroughSerializer,
    GameItemSerializer,
    GameSaveSerializer,
    GameStateSerializer,
    EndingSerializer,
    LocationSerializer,
    PersonalStatsSerializer,
    PlaythroughSerializer,
)
from users.models import UserProfile
from .serializers import LoginSerializer, ProfileSerializer, RegisterSerializer


@extend_schema(responses=inline_serializer(name="HealthResponse", fields={"status": serializers.CharField(), "service": serializers.CharField()}))
@api_view(["GET"])
@permission_classes([permissions.AllowAny])
def health(request):
    return Response({"status": "ok", "service": "lateforclass-api"})


@method_decorator(ensure_csrf_cookie, name="dispatch")
class CsrfTokenView(APIView):
    permission_classes = (permissions.AllowAny,)

    @extend_schema(responses={200: OpenApiResponse(description="CSRF cookie установлен")})
    def get(self, request):
        from django.middleware.csrf import get_token

        return Response({"csrfToken": get_token(request)})


class GuestModeView(APIView):
    permission_classes = (permissions.AllowAny,)

    @extend_schema(responses={200: OpenApiResponse(description="Гостевой прогресс хранится только в браузере")})
    def get(self, request):
        return Response({"mode": "local", "registrationRequired": False, "transferAvailable": True})


@method_decorator(csrf_protect, name="dispatch")
class RegisterView(APIView):
    permission_classes = (permissions.AllowAny,)

    @extend_schema(request=RegisterSerializer, responses={201: ProfileSerializer})
    def post(self, request):
        serializer = RegisterSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        User = get_user_model()
        candidate = User(username=data["username"], email=data["email"])
        try:
            validate_password(data["password"], user=candidate)
        except DjangoValidationError as exc:
            raise ValidationError({"password": list(exc.messages)}) from exc
        with transaction.atomic():
            user = User.objects.create_user(username=data["username"], email=data["email"], password=data["password"])
            profile = UserProfile.objects.create(user=user, display_name=data.get("display_name", ""))
        login(request, user)
        return Response(ProfileSerializer(profile).data, status=status.HTTP_201_CREATED)


@method_decorator(csrf_protect, name="dispatch")
class LoginView(APIView):
    permission_classes = (permissions.AllowAny,)

    @extend_schema(request=LoginSerializer, responses={200: ProfileSerializer, 400: OpenApiResponse(description="Неверные учётные данные")})
    def post(self, request):
        serializer = LoginSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = authenticate(request, **serializer.validated_data)
        if user is None:
            return Response({"detail": "Неверное имя пользователя или пароль."}, status=status.HTTP_400_BAD_REQUEST)
        login(request, user)
        profile, _ = UserProfile.objects.get_or_create(user=user)
        return Response(ProfileSerializer(profile).data)


class LogoutView(APIView):
    permission_classes = (permissions.IsAuthenticated,)

    @extend_schema(request=None, responses={204: None})
    def post(self, request):
        logout(request)
        return HttpResponse(status=204)


class MeView(APIView):
    permission_classes = (permissions.IsAuthenticated,)

    @extend_schema(responses={200: ProfileSerializer})
    def get(self, request):
        profile, _ = UserProfile.objects.get_or_create(user=request.user)
        return Response(ProfileSerializer(profile).data)


class PublicCatalogList(generics.ListAPIView):
    permission_classes = (permissions.AllowAny,)

    def get_queryset(self):
        return self.queryset.filter(is_active=True, content_version__is_active=True).select_related("content_version")


class CharacterListView(PublicCatalogList):
    queryset = Character.objects.all()
    serializer_class = CharacterSerializer


class ItemListView(PublicCatalogList):
    queryset = GameItem.objects.all()
    serializer_class = GameItemSerializer


class LocationListView(PublicCatalogList):
    queryset = Location.objects.all()
    serializer_class = LocationSerializer


class ContentVersionListView(generics.ListAPIView):
    permission_classes = (permissions.AllowAny,)
    queryset = ContentVersion.objects.filter(is_active=True)
    serializer_class = ContentVersionSerializer


class AchievementListView(generics.ListAPIView):
    permission_classes = (permissions.AllowAny,)
    queryset = AchievementDefinition.objects.filter(is_active=True, content_version__is_active=True).select_related("content_version")
    serializer_class = AchievementSerializer


class EndingListView(generics.ListAPIView):
    permission_classes = (permissions.AllowAny,)
    queryset = EndingDefinition.objects.filter(is_active=True, content_version__is_active=True).select_related("content_version")
    serializer_class = EndingSerializer


class SaveView(APIView):
    permission_classes = (permissions.IsAuthenticated,)

    @extend_schema(operation_id="retrieveGameSave", responses={200: GameSaveSerializer, 404: OpenApiResponse(description="Сохранение не найдено")})
    def get(self, request, slot="main"):
        save = GameSave.objects.filter(user=request.user, slot=slot).prefetch_related("inventory").first()
        if save is None:
            raise NotFound("Сохранение не найдено.")
        return Response(GameSaveSerializer(save).data)

    @extend_schema(operation_id="storeGameSave", request=GameStateSerializer, responses={200: GameSaveSerializer, 400: OpenApiResponse(description="Состояние не прошло проверку")})
    def put(self, request, slot="main"):
        serializer = GameStateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        with transaction.atomic():
            save, _ = GameSave.objects.select_for_update().get_or_create(
                user=request.user,
                slot=slot,
                defaults={
                    "content_version": data["content_version"],
                    "current_location": data["current_location"],
                    "remaining_game_seconds": data["remaining_game_seconds"],
                    "money": data["money"],
                    "story_flags": data["story_flags"],
                    "state_json": data["state_json"],
                },
            )
            if save.current_playthrough_id is None or save.current_playthrough.completed_at is not None or save.content_version_id != data["content_version"].id:
                save.current_playthrough = Playthrough.objects.create(user=request.user, content_version=data["content_version"])
            save.content_version = data["content_version"]
            save.current_location = data["current_location"]
            save.remaining_game_seconds = data["remaining_game_seconds"]
            save.money = data["money"]
            save.story_flags = data["story_flags"]
            save.schema_version = data["schema_version"]
            save.state_json = data["state_json"]
            save.save()
            items = GameItem.objects.filter(content_version=data["content_version"], slug__in=data["inventory"])
            SaveInventory.objects.filter(save=save).delete()
            SaveInventory.objects.bulk_create([SaveInventory(save=save, item=item) for item in items])
        return Response(GameSaveSerializer(save).data)


class GuestImportView(APIView):
    permission_classes = (permissions.IsAuthenticated,)

    @extend_schema(request=GameStateSerializer, responses={200: GameSaveSerializer})
    def post(self, request):
        """Import a locally stored guest snapshot into the authenticated user's main slot."""
        save_view = SaveView()
        save_view.request = request
        return save_view.put(request, slot="main")


class PlaythroughListView(generics.ListAPIView):
    permission_classes = (permissions.IsAuthenticated,)
    serializer_class = PlaythroughSerializer

    def get_queryset(self):
        return Playthrough.objects.filter(user=self.request.user).select_related("content_version", "ending")


class FinishPlaythroughView(APIView):
    permission_classes = (permissions.IsAuthenticated,)

    @extend_schema(request=FinishPlaythroughSerializer, responses={200: PlaythroughSerializer, 404: OpenApiResponse(description="Прохождение не найдено")})
    def post(self, request, playthrough_id):
        serializer = FinishPlaythroughSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        with transaction.atomic():
            run = Playthrough.objects.select_for_update().filter(user=request.user, pk=playthrough_id).select_related("content_version").first()
            if run is None:
                raise NotFound("Прохождение не найдено.")
            ending = EndingDefinition.objects.filter(content_version=run.content_version, slug=data["ending"], is_active=True).first()
            if ending is None:
                raise ValidationError({"ending": "Концовка недоступна для версии контента прохождения."})
            if run.completed_at is None:
                run.ending = ending
                run.route = data.get("route", "")
                run.reported_stats = data["stats"]
                run.completed_at = timezone.now()
                run.save(update_fields=("ending", "route", "reported_stats", "completed_at"))
                ProgressionRecord.objects.create(user=request.user, playthrough=run, ending=ending)
                for slug in data["achievements"]:
                    achievement = AchievementDefinition.objects.filter(content_version=run.content_version, slug=slug, is_active=True).first()
                    if achievement:
                        AchievementUnlock.objects.get_or_create(user=request.user, achievement=achievement, defaults={"source_playthrough": run})
                stats, _ = PersonalStats.objects.get_or_create(user=request.user)
                stats.playthrough_count = Playthrough.objects.filter(user=request.user, completed_at__isnull=False).count()
                stats.endings_seen = list(Playthrough.objects.filter(user=request.user, ending__isnull=False).values_list("ending__slug", flat=True).distinct())
                stats.achievements_unlocked = AchievementUnlock.objects.filter(user=request.user).count()
                stats.save()
        return Response(PlaythroughSerializer(run).data)


class AchievementUnlockListView(generics.ListAPIView):
    permission_classes = (permissions.IsAuthenticated,)
    serializer_class = AchievementUnlockSerializer

    def get_queryset(self):
        return AchievementUnlock.objects.filter(user=self.request.user).select_related("achievement")


class PersonalStatsView(APIView):
    permission_classes = (permissions.IsAuthenticated,)

    @extend_schema(responses={200: PersonalStatsSerializer})
    def get(self, request):
        stats, _ = PersonalStats.objects.get_or_create(user=request.user)
        return Response(PersonalStatsSerializer(stats).data)
