# LateForClass — «Успеть на пару»

Монорепозиторий браузерной 2D игры с пиксельной графикой. Утверждённый базовый стек: Django 5.2 LTS и Django REST Framework, React + TypeScript + Vite, Phaser 3, Zustand, Tiled, PostgreSQL, Docker Compose и GitHub Actions.

## Быстрый запуск

1. Скопируйте `.env.example` в `.env` и при необходимости измените локальные значения.
2. Установите Docker Desktop с Compose v2.
3. Из корня репозитория выполните `docker compose up --build`.
4. Откройте frontend: <http://localhost:3000>. API: <http://localhost:8000/api/v1/health/>.

Первый запуск собирает образы, ждёт готовности PostgreSQL и применяет миграции Django перед запуском API. PostgreSQL доступен только в сети Compose и не публикуется на хост.

## Структура

| Каталог | Назначение |
|---|---|
| `backend/` | Django, REST API, миграции и Python lock-файл |
| `frontend/` | React, TypeScript, Phaser 3, Zustand, Vite и npm lock-файл |
| `assets/` | исходные графические/звуковые ресурсы и карты Tiled; права и источники фиксируются до добавления |
| `narrative/` | сценарные материалы после согласования |
| `design/` | дизайн-решения и спецификации |
| `docs/` | архитектура, разработка и решения проекта |
| `tests/` | будущие интеграционные и сквозные проверки; сейчас проверочные наборы не настроены |

## Разработка без Docker

Требуются Python 3.13, Node.js 22.12+ и uv. Backend: `cd backend`, `uv sync --frozen`, затем `uv run python manage.py migrate` и `uv run python manage.py runserver 0.0.0.0:8000`. Для PostgreSQL задайте переменные из `.env.example` в текущем окружении или запустите только службу БД командой `docker compose up db`.

Frontend: `cd frontend`, `npm ci`, `npm run dev -- --host 0.0.0.0`. Vite слушает порт 3000 и перенаправляет `/api` на `http://localhost:8000`.

Backend API, session/CSRF flow, гостевой импорт, версия схемы сохранения и OpenAPI описаны в [docs/API.md](docs/API.md). Pytest-набор запускается из корня: `uv run --directory backend pytest`.

## Командная работа

`main` — стабильные версии; `develop` — интеграция; `developer`, `designer`, `writer` и `tester` — долгие ролевые ветки. Изменения в `main` и `develop` принимаются через Pull Request. Правила описаны в [CONTRIBUTING.md](CONTRIBUTING.md), архитектура — в [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), локальная настройка GitHub — в [docs/GITHUB_SETUP.md](docs/GITHUB_SETUP.md).

Контракт backend API, session/CSRF flow, гостевой импорт и JSON-схема сохранений описаны в [docs/API.md](docs/API.md); интерактивная OpenAPI-документация доступна по `/api/v1/schema/swagger-ui/` при запущенном backend.

## Статус и границы

Это начальный технический каркас: готового игрового цикла, уровней, персонажей, повествования и художественных ресурсов пока нет. Не добавляйте внешние материалы без подтверждённых лицензий/прав и записи источника. Лицензия самого проекта отдельно не определена. Проверки CI заданы, но локальный запуск, сборка, миграции и браузерный сценарий не считаются проверенными до фактического запуска.
