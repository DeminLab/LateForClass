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
| `tests/` | будущие интеграционные и сквозные проверки; проверочные наборы не настроены |

## Разработка без Docker

Требуются Python 3.13, Node.js 22.12+ и uv. Backend: `cd backend`, `uv sync --frozen`, затем `uv run python manage.py migrate` и `uv run python manage.py runserver 0.0.0.0:8000`. Для PostgreSQL задайте переменные из `.env.example` в текущем окружении или запустите только службу БД командой `docker compose up db`.

Frontend: `cd frontend`, `npm ci`, `npm run dev -- --host 0.0.0.0`. Vite слушает порт 3000 и перенаправляет `/api` на `http://localhost:8000`.

## Игровой срез

В браузере доступен маршрут «Успеть на пару»: квартира → остановка → автобус или пеший путь → кампус → коридор → аудитория 204. Игрок перемещается с клавишами A/D или ←/→, взаимодействует через E, осматривается через Q, выбирает варианты клавишами 1–3 и ставит игру на паузу через Esc. Время, деньги, предметы и решения влияют на прохождение.

Сцены используют созданные для проекта пиксельные фоны WebP и процедурно нарисованные персонажи. Новые зависимости не добавлялись. Визуальное направление и управление описаны в `design/README.md`; происхождение ресурсов — в `assets/README.md`.

## Командная работа

`main` — стабильные версии; `develop` — интеграция; `developer`, `designer`, `writer` и `tester` — долгие ролевые ветки. Изменения в `main` и `develop` принимаются через Pull Request. Правила описаны в [CONTRIBUTING.md](CONTRIBUTING.md), архитектура — в [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), локальная настройка GitHub — в [docs/GITHUB_SETUP.md](docs/GITHUB_SETUP.md).

CI workflows настроены. В этой задаче локальные сборка и браузерный сценарий не запускались.
