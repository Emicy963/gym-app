FROM node:24-alpine AS frontend
WORKDIR /app/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY frontend/ ./
RUN npm run build

FROM python:3.13-slim
ENV PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1
WORKDIR /app/backend
COPY backend/requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt
COPY backend/ ./
COPY --from=frontend /app/frontend/dist /app/frontend/dist
RUN python -m whitenoise.compress --quiet /app/frontend/dist
# As definições de produção exigem segredos que não existem durante a compilação.
RUN DJANGO_SETTINGS_MODULE=config.settings_dev python manage.py collectstatic --noinput
RUN useradd --system app
USER app
ENV DJANGO_SETTINGS_MODULE=config.settings PORT=8000
EXPOSE 8000
# As fotos passam para o R2 sem atrasar o arranque; tirar com a coluna antiga (body/models.py).
# Um só worker: os contadores do limite de tentativas vivem em memória (ver settings.py).
CMD ["sh", "-c", "python manage.py migrate --noinput && python manage.py seed && python manage.py clearsessions && { python manage.py move_photos & } && exec gunicorn config.wsgi --bind 0.0.0.0:$PORT --workers 1 --threads 8 --access-logfile -"]
