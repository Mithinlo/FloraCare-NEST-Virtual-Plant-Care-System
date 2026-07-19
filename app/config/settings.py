"""
Configuration dataclasses.
Each section of the application has its own typed config object.
"""
from dataclasses import dataclass, field
from typing import List, Optional


@dataclass
class DatabaseConfig:
    uri: str
    name: str
    max_pool_size: int = 50
    min_pool_size: int = 5
    server_selection_timeout_ms: int = 5000

    def __post_init__(self):
        if not self.uri:
            raise ValueError("MONGODB_URI is required")
        if not self.name:
            raise ValueError("DATABASE_NAME is required")


@dataclass
class SecurityConfig:
    secret_key: str
    allowed_origins: List[str]
    max_content_length: int = 16 * 1024 * 1024   # 16 MB
    session_timeout: int = 86400                   # 24 h
    csrf_enabled: bool = True

    def __post_init__(self):
        if len(self.secret_key) < 32:
            raise ValueError("SECRET_KEY must be at least 32 characters")


@dataclass
class LoggingConfig:
    level: str = "INFO"
    fmt: str = "%(asctime)s [%(levelname)s] %(name)s: %(message)s"
    file_path: Optional[str] = None
    max_bytes: int = 10 * 1024 * 1024   # 10 MB
    backup_count: int = 5

    def __post_init__(self):
        valid = {"DEBUG", "INFO", "WARNING", "ERROR", "CRITICAL"}
        if self.level.upper() not in valid:
            raise ValueError(f"LOG_LEVEL must be one of {valid}")
