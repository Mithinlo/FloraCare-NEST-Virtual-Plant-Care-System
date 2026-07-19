# ─────────────────────────────────────────────────────────────────────────────
# FloraNest Care — Production Dockerfile
# Multi-stage build: keeps the final image lean (~200 MB vs ~600 MB)
# ─────────────────────────────────────────────────────────────────────────────

# ── Stage 1: Build dependencies ───────────────────────────────────────────────
FROM python:3.11-slim AS builder

WORKDIR /build

# Only the packages needed to compile Python wheels
# Pillow needs libjpeg + zlib; everything else is pure Python
RUN apt-get update && apt-get install -y --no-install-recommends \
        gcc \
        libjpeg-dev \
        zlib1g-dev \
    && rm -rf /var/lib/apt/lists/*

COPY requirements.txt .
RUN pip install --no-cache-dir --prefix=/install -r requirements.txt


# ── Stage 2: Runtime image ────────────────────────────────────────────────────
FROM python:3.11-slim AS runtime

# Metadata
LABEL maintainer="FloraNest Care"
LABEL description="Production Flask application"

# Runtime-only system packages (curl for HEALTHCHECK only)
RUN apt-get update && apt-get install -y --no-install-recommends \
        curl \
        libjpeg62-turbo \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Copy installed Python packages from builder stage
COPY --from=builder /install /usr/local

# Copy application source
COPY app/           ./app/
COPY static/        ./static/
COPY templates/     ./templates/
COPY app.py         .

# Runtime directories
RUN mkdir -p uploads logs

# Non-root user — created before chown for layer efficiency
RUN groupadd -r appgroup && useradd -r -g appgroup -d /app -s /sbin/nologin appuser \
    && chown -R appuser:appgroup /app

USER appuser

# ── Environment defaults (override at runtime via env vars / secrets) ─────────
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    FLASK_APP=app.py \
    FLASK_ENV=production \
    PORT=5000 \
    # Gunicorn worker count: 2 × CPU + 1 is the standard formula.
    # Override with WEB_CONCURRENCY env var on your platform.
    WEB_CONCURRENCY=3

EXPOSE 5000

# Health check — uses the /health endpoint added in the security audit
HEALTHCHECK --interval=30s --timeout=10s --start-period=15s --retries=3 \
    CMD curl -f http://localhost:${PORT}/health || exit 1

# ── Entrypoint ────────────────────────────────────────────────────────────────
# Uses gevent worker class required by Flask-SocketIO.
# WEB_CONCURRENCY is read from the environment (set above or by the platform).
CMD gunicorn app:app \
      --bind "0.0.0.0:${PORT}" \
      --workers "${WEB_CONCURRENCY}" \
      --worker-class gevent \
      --worker-connections 1000 \
      --timeout 120 \
      --keep-alive 5 \
      --log-level info \
      --access-logfile - \
      --error-logfile - \
      --forwarded-allow-ips "*"
