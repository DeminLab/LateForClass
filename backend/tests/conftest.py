import pytest
from django.contrib.auth import get_user_model
from rest_framework.test import APIClient

from achievements.models import AchievementDefinition, EndingDefinition
from game.models import Character, ContentVersion, GameItem, Location


@pytest.fixture
def content():
    version = ContentVersion.objects.create(version="day-1.0", is_active=True)
    location = Location.objects.create(content_version=version, slug="apartment", name="Квартира")
    item = GameItem.objects.create(content_version=version, slug="student-id", name="Студенческий билет")
    character = Character.objects.create(content_version=version, slug="driver", name="Водитель")
    achievement = AchievementDefinition.objects.create(content_version=version, slug="helped-driver", name="Помощник", description="Помог водителю")
    ending = EndingDefinition.objects.create(content_version=version, slug="on-time", name="Успел")
    return {"version": version, "location": location, "item": item, "character": character, "achievement": achievement, "ending": ending}


@pytest.fixture
def user(db):
    return get_user_model().objects.create_user(username="player-one", email="one@example.test", password="Correct-Horse-Battery-42!")


@pytest.fixture
def client():
    return APIClient()


@pytest.fixture
def authenticated_client(client, user):
    client.force_authenticate(user=user)
    return client
