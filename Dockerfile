FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1
ENV PYTHONUNBUFFERED=1
ENV PYTHONPATH=/app/services/api

WORKDIR /app

COPY services/api/requirements.txt /app/requirements.txt

RUN pip install --no-cache-dir -r /app/requirements.txt

COPY services/api /app/services/api

EXPOSE 8000

CMD ["sh", "-c", "uvicorn echo_api.main:app --app-dir /app/services/api --host 0.0.0.0 --port ${PORT:-8000}"]
