"""
Database connection manager.
Owns the MongoClient lifecycle. Everything else imports `db_manager`.
"""
import logging
from typing import Optional

import gridfs
from pymongo import MongoClient
from pymongo.collection import Collection

logger = logging.getLogger(__name__)

# Indexes to create on first connect: {collection: [(field, direction), ...]}
_INDEXES = {
    "users":         [("email", 1), ("role", 1)],
    "nurseries":     [("owner_id", 1)],
    "plants":        [("nursery_id", 1), ("category", 1), ("price", 1)],
    "requests":      [("customer_id", 1), ("nursery_id", 1), ("status", 1)],
    "notifications": [("user_id", 1), ("read", 1)],
    "activities":    [("user_id", 1), ("timestamp", -1)],
    "payments":      [("customer_id", 1), ("owner_id", 1), ("payment_intent_id", 1)],
    "wallets":               [("owner_id", 1)],
    "wallet_transactions":   [("wallet_id", 1), ("created_at", -1)],
    "withdrawals":           [("owner_id", 1), ("status", 1), ("created_at", -1)],
    "payment_verifications": [("order_id", 1), ("customer_id", 1), ("status", 1), ("created_at", -1)],
    "caretakers":            [("user_id", 1)],
    "job_postings":          [("owner_id", 1), ("nursery_id", 1), ("status", 1)],
    "job_applications":      [("job_id", 1), ("caretaker_id", 1), ("status", 1)],
    "assigned_tasks":        [("caretaker_id", 1), ("nursery_id", 1), ("status", 1)],
}

_UNIQUE_INDEXES = {
    "users": ["email"],
    "payments": ["payment_intent_id"],
    "wallets": ["owner_id"],
    "payment_verifications": ["order_id"],
    "caretakers": ["user_id"],
}


class DatabaseManager:
    """
    Wraps a single MongoClient.
    Call connect() once at app startup; use get_collection() everywhere else.
    """

    def __init__(self):
        self._client: Optional[MongoClient] = None
        self.db = None
        self.fs = None
        self._ready = False

    # ------------------------------------------------------------------
    # Lifecycle
    # ------------------------------------------------------------------

    def connect(self) -> bool:
        from app.config import config          # late import avoids circular dep

        try:
            logger.info("Connecting to MongoDB …")
            uri = config.database.uri
            self._client = MongoClient(
                uri,
                serverSelectionTimeoutMS=config.database.server_selection_timeout_ms,
                maxPoolSize=config.database.max_pool_size,
                minPoolSize=config.database.min_pool_size,
                tls=("mongodb+srv://" in uri),
                retryWrites=True,
            )
            self._client.admin.command("ping")
            self.db = self._client[config.database.name]
            self.fs = gridfs.GridFS(self.db)
            self._ready = True
            logger.info("MongoDB connected — db: %s", config.database.name)
            return True
        except Exception as exc:
            logger.error("MongoDB connection failed: %s", exc)
            return False

    def init_collections(self) -> bool:
        """Create collections and indexes idempotently."""
        if not self._ready:
            return False
        try:
            existing = set(self.db.list_collection_names())
            for name in _INDEXES:
                if name not in existing:
                    self.db.create_collection(name)
                    logger.debug("Created collection: %s", name)

            for coll_name, fields in _INDEXES.items():
                coll = self.db[coll_name]
                unique_fields = _UNIQUE_INDEXES.get(coll_name, [])
                for field, direction in fields:
                    unique = field in unique_fields
                    coll.create_index([(field, direction)], unique=unique,
                                      background=True)

            logger.info("Database indexes ensured")
            return True
        except Exception as exc:
            logger.error("init_collections failed: %s", exc)
            return False

    def close(self) -> None:
        if self._client:
            self._client.close()
            self._ready = False
            logger.info("MongoDB connection closed")

    # ------------------------------------------------------------------
    # Access
    # ------------------------------------------------------------------

    def get_collection(self, name: str) -> Collection:
        if not self._ready:
            raise RuntimeError("Database not connected — call connect() first")
        return self.db[name]

    @property
    def is_ready(self) -> bool:
        return self._ready


# Module-level singleton — import this everywhere
db_manager = DatabaseManager()
