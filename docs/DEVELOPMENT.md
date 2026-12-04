# Локальная разработка

## Требования

- Docker Desktop и Docker Compose v2 для запуска полного набора сервисов.
- Либо Python 3.13 и `uv`, Node.js 22.12+ и npm для запуска frontend/backend отдельно.

## Compose

```sh
cp .env.example .env
docker compose up --build
```

На Windows PowerShell используйте `Copy-Item .env.example .env`. Frontend слушает `http://localhost:3000`, API — `http://localhost:8000/api/v1/health/`. Остановка: `docker compose down`; именованный том БД сохраняется. `docker compose down -v` удалит том и данные.

Backend в контейнере применяет миграции при старте. Для новой миграции: `docker compose exec backend uv run python manage.py makemigrations`, затем проверьте и сохраните созданный файл.

## Отдельный запуск

Backend должен иметь доступ к PostgreSQL с параметрами из `.env.example`; измените `POSTGRES_HOST` на `localhost` для локального процесса. В каталоге `backend`: `uv sync --frozen`, `uv run python manage.py migrate`, `uv run python manage.py runserver 0.0.0.0:8000`.

В каталоге `frontend`: `npm ci`, `npm run dev -- --host 0.0.0.0`. Вне Compose задайте `VITE_API_PROXY_TARGET=http://localhost:8000` в `frontend/.env.development.local`. Production deployment этим dev-каркасом не описан.
