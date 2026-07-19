"""
Configuration loader.
Reads environment variables, validates them, and exposes a single
`config` singleton used everywhere in the application.
"""
import os
import logging
from pathlib import Path
from typing import List

from dotenv import load_dotenv

from .settings import DatabaseConfig, SecurityConfig, LoggingConfig

load_dotenv()


class Config:
    """
    Central application configuration.

    Usage:
        from app.config import config
        print(config.database.name)
    """

    def __init__(self):
        self._require_env("SECRET_KEY")
        self._load()
        self._configure_logging()

    # ------------------------------------------------------------------
    # Internal helpers
    # ------------------------------------------------------------------

    @staticmethod
    def _require_env(*names: str) -> None:
        missing = [n for n in names if not os.getenv(n)]
        if missing:
            raise ValueError(f"Missing required env vars: {', '.join(missing)}")

    @staticmethod
    def _bool(key: str, default: bool = False) -> bool:
        return os.getenv(key, str(default)).lower() == "true"

    @staticmethod
    def _int(key: str, default: int) -> int:
        try:
            return int(os.getenv(key, default))
        except (TypeError, ValueError):
            return default

    def _load(self) -> None:
        self.flask_env = os.getenv("FLASK_ENV", "development")
        self.debug     = self._bool("FLASK_DEBUG")
        self.port      = self._int("PORT", 5000)
        self.host      = os.getenv("HOST", "0.0.0.0")
        self.testing   = self._bool("TESTING")

        self.security = SecurityConfig(
            secret_key=os.getenv("SECRET_KEY"),
            allowed_origins=self._parse_origins(),
            max_content_length=self._int("MAX_CONTENT_LENGTH", 16 * 1024 * 1024),
            session_timeout=self._int("SESSION_TIMEOUT", 86400),
            csrf_enabled=self._bool("CSRF_ENABLED", True),
        )

        self.database = DatabaseConfig(
            uri=os.getenv("MONGODB_URI", os.getenv("MONGO_URI", "mongodb://localhost:27017/")),
            name=os.getenv("DATABASE_NAME", "plant_care_db"),
            max_pool_size=self._int("DB_MAX_POOL_SIZE", 50),
            min_pool_size=self._int("DB_MIN_POOL_SIZE", 5),
        )



        self.logging = LoggingConfig(
            level=os.getenv("LOG_LEVEL", "INFO"),
            file_path=os.getenv("LOG_FILE_PATH"),
            max_bytes=self._int("LOG_MAX_BYTES", 10 * 1024 * 1024),
            backup_count=self._int("LOG_BACKUP_COUNT", 5),
        )

        self.redis_url  = os.getenv("REDIS_URL", "")
        self.sentry_dsn = os.getenv("SENTRY_DSN", "")

        # Convenience alias — some older code reads config.log_level directly
        self.log_level = self.logging.level

    def _parse_origins(self) -> List[str]:
        raw = os.getenv("ALLOWED_ORIGINS", "http://localhost:5000,http://127.0.0.1:5000")
        return [o.strip() for o in raw.split(",") if o.strip()]

    def _configure_logging(self) -> None:
        level = getattr(logging, self.logging.level.upper(), logging.INFO)
        handlers = [logging.StreamHandler()]

        if self.logging.file_path and not self.is_testing:
            from logging.handlers import RotatingFileHandler
            Path(self.logging.file_path).parent.mkdir(parents=True, exist_ok=True)
            fh = RotatingFileHandler(
                self.logging.file_path,
                maxBytes=self.logging.max_bytes,
                backupCount=self.logging.backup_count,
                encoding="utf-8",
            )
            fh.setFormatter(logging.Formatter(self.logging.fmt))
            handlers.append(fh)

        logging.basicConfig(level=level, format=self.logging.fmt,
                            handlers=handlers, force=True)

    # ------------------------------------------------------------------
    # Convenience properties
    # ------------------------------------------------------------------

    @property
    def is_production(self) -> bool:
        return self.flask_env == "production"

    @property
    def is_development(self) -> bool:
        return self.flask_env == "development"

    @property
    def is_testing(self) -> bool:
        return self.testing or self.flask_env == "testing"

    def __repr__(self) -> str:
        return f"Config(env={self.flask_env}, db={self.database.name})"


# ── Singleton ─────────────────────────────────────────────────────────
config = Config()


def get_config() -> Config:
    """Return the global Config singleton."""
    return config
