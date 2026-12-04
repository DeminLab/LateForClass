import pytest
from django.contrib.auth import get_user_model
from rest_framework.test import APIClient

from achievements.models import AchievementUnlock, PersonalStats
from saves.models import GameSave, Playthrough


pytestmark = pytest.mark.django_db


def game_state(content, **overrides):
    state = {
        "schema_version": 1,
        "content_version": content["version"].version,
        "current_location": content["location"].slug,
        "inventory": [content["item"].slug],
        "remaining_game_seconds": 1680,
        "money": 20,
        "story_flags": ["alarm_seen"],
    }
    state.update(overrides)
    return state


def test_guest_mode_and_catalogs_are_public(client, content):
    assert client.get("/api/v1/guest/").json() == {"mode": "local", "registrationRequired": False, "transferAvailable": True}
    assert client.get("/api/v1/game/characters/").json()[0]["slug"] == "driver"
    assert client.get("/api/v1/game/items/").json()[0]["slug"] == "student-id"
    assert client.get("/api/v1/game/locations/").json()[0]["slug"] == "apartment"
    assert client.get("/api/v1/game/content-versions/").json()[0]["version"] == "day-1.0"


def test_save_round_trip_and_owner_isolation(authenticated_client, content, user):
    response = authenticated_client.put("/api/v1/saves/", game_state(content), format="json")
    assert response.status_code == 200
    assert response.json()["state_json"]["schema_version"] == 1
    assert response.json()["inventory"] == ["student-id"]
    assert GameSave.objects.get(user=user).current_location == content["location"]

    other = get_user_model().objects.create_user(username="player-two", password="Correct-Horse-Battery-42!")
    other_client = APIClient()
    other_client.force_authenticate(user=other)
    assert other_client.get("/api/v1/saves/").status_code == 404
    assert other_client.put("/api/v1/saves/", game_state(content), format="json").status_code == 200
    assert GameSave.objects.count() == 2


@pytest.mark.parametrize("patch", [
    {"schema_version": 2},
    {"extra": "not allowed"},
    {"remaining_game_seconds": 1801},
    {"money": True},
    {"inventory": ["missing-item"]},
    {"story_flags": ["valid", "bad flag"]},
])
def test_invalid_or_future_save_schema_is_rejected(authenticated_client, content, patch):
    response = authenticated_client.put("/api/v1/saves/", game_state(content, **patch), format="json")
    assert response.status_code == 400
    assert GameSave.objects.count() == 0


def test_guest_snapshot_import_requires_session(authenticated_client, client, content, user):
    state = game_state(content)
    anonymous_client = APIClient()
    assert anonymous_client.post("/api/v1/saves/import-guest/", state, format="json").status_code == 403
    response = authenticated_client.post("/api/v1/saves/import-guest/", state, format="json")
    assert response.status_code == 200
    assert GameSave.objects.get(user=user).state_json["content_version"] == "day-1.0"


def test_login_requires_csrf_for_session_authentication(user):
    client = APIClient(enforce_csrf_checks=True)
    assert client.get("/api/v1/auth/csrf/").status_code == 200
    credentials = {"username": user.username, "password": "Correct-Horse-Battery-42!"}
    assert client.post("/api/v1/auth/login/", credentials, format="json").status_code == 403
    token = client.cookies["csrftoken"].value
    response = client.post("/api/v1/auth/login/", credentials, format="json", HTTP_X_CSRFTOKEN=token)
    assert response.status_code == 200
    assert client.get("/api/v1/auth/me/").json()["username"] == user.username
    assert "sessionid" in client.cookies


def test_authenticated_save_mutations_require_csrf(authenticated_client, content, user):
    csrf_client = APIClient(enforce_csrf_checks=True)
    csrf_client.login(username=user.username, password="Correct-Horse-Battery-42!")
    state = game_state(content)
    assert csrf_client.put("/api/v1/saves/", state, format="json").status_code == 403
    csrf_client.get("/api/v1/auth/csrf/")
    token = csrf_client.cookies["csrftoken"].value
    assert csrf_client.put("/api/v1/saves/", state, format="json", HTTP_X_CSRFTOKEN=token).status_code == 200


def test_registration_creates_profile_and_session(client):
    client = APIClient(enforce_csrf_checks=True)
    client.get("/api/v1/auth/csrf/")
    token = client.cookies["csrftoken"].value
    response = client.post("/api/v1/auth/register/", {
        "username": "new-player",
        "email": "new@example.test",
        "display_name": "Игрок",
        "password": "Strong-Correct-Horse-42!",
    }, format="json", HTTP_X_CSRFTOKEN=token)
    assert response.status_code == 201
    assert response.json()["display_name"] == "Игрок"
    assert client.get("/api/v1/auth/me/").status_code == 200


def test_private_progress_and_untrusted_personal_results(authenticated_client, content, user):
    saved = authenticated_client.put("/api/v1/saves/", game_state(content), format="json")
    run = Playthrough.objects.get(user=user)
    response = authenticated_client.post(f"/api/v1/saves/playthroughs/{run.pk}/finish/", {
        "ending": "on-time",
        "route": "bus12",
        "stats": {"elapsed_game_seconds": 120},
        "achievements": ["helped-driver"],
    }, format="json")
    assert response.status_code == 200
    assert response.json()["client_reported"] is True
    assert AchievementUnlock.objects.filter(user=user, client_reported=True).count() == 1
    assert PersonalStats.objects.get(user=user).endings_seen == ["on-time"]
    assert authenticated_client.get("/api/v1/saves/playthroughs/").json()[0]["ending"] == "on-time"
    assert authenticated_client.get("/api/v1/achievements/unlocked/").json()[0]["achievement"]["slug"] == "helped-driver"
    assert authenticated_client.get("/api/v1/achievements/stats/").json()["playthrough_count"] == 1

    other = get_user_model().objects.create_user(username="not-owner", password="Correct-Horse-Battery-42!")
    other_client = APIClient()
    other_client.force_authenticate(user=other)
    assert other_client.post(f"/api/v1/saves/playthroughs/{run.pk}/finish/", {"ending": "on-time"}, format="json").status_code == 404


def test_openapi_schema_and_swagger_ui_are_available(client):
    schema = client.get("/api/v1/schema/")
    assert schema.status_code == 200
    assert b"/api/v1/saves/" in schema.content
    assert client.get("/api/v1/schema/swagger-ui/").status_code == 200


