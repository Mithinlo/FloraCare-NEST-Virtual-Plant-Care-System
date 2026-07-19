"""
BaseRepository
Generic CRUD operations shared by every repository.
Repositories get their collection from the DatabaseManager singleton.
"""
import logging
from typing import Dict, List, Optional

from bson import ObjectId
from bson.errors import InvalidId

logger = logging.getLogger(__name__)


class BaseRepository:
    """
    Thin wrapper around a single MongoDB collection.

    Sub-classes call super().__init__('collection_name') and then
    use self.collection directly for anything beyond basic CRUD.
    """

    def __init__(self, collection_name: str):
        self.collection_name = collection_name

    @property
    def collection(self):
        # Import here to avoid a circular import at module load time
        from app.db import db_manager
        return db_manager.get_collection(self.collection_name)

    # ------------------------------------------------------------------
    # Helpers
    # ------------------------------------------------------------------

    @staticmethod
    def _to_object_id(doc_id: str) -> Optional[ObjectId]:
        try:
            return ObjectId(doc_id)
        except (InvalidId, TypeError):
            logger.warning(f"Invalid ObjectId: {doc_id!r}")
            return None

    @staticmethod
    def _serialize(doc: Optional[Dict]) -> Optional[Dict]:
        """Convert _id to string in-place and return the doc."""
        if doc and "_id" in doc:
            doc["_id"] = str(doc["_id"])
        return doc

    # ------------------------------------------------------------------
    # CRUD
    # ------------------------------------------------------------------

    def find_by_id(self, doc_id: str) -> Optional[Dict]:
        oid = self._to_object_id(doc_id)
        if not oid:
            return None
        try:
            return self._serialize(self.collection.find_one({"_id": oid}))
        except Exception as e:
            logger.error(f"[{self.collection_name}] find_by_id({doc_id}): {e}")
            return None

    def find_one(self, query: Dict) -> Optional[Dict]:
        try:
            return self._serialize(self.collection.find_one(query))
        except Exception as e:
            logger.error(f"[{self.collection_name}] find_one: {e}")
            return None

    def find_many(self, query: Dict = None, sort: list = None,
                  limit: int = 0, skip: int = 0) -> List[Dict]:
        try:
            cursor = self.collection.find(query or {})
            if sort:
                cursor = cursor.sort(sort)
            if skip:
                cursor = cursor.skip(skip)
            if limit:
                cursor = cursor.limit(limit)
            return [self._serialize(d) for d in cursor]
        except Exception as e:
            logger.error(f"[{self.collection_name}] find_many: {e}")
            return []

    def insert_one(self, document: Dict) -> Optional[str]:
        try:
            result = self.collection.insert_one(document)
            return str(result.inserted_id)
        except Exception as e:
            logger.error(f"[{self.collection_name}] insert_one: {e}")
            return None

    def update_by_id(self, doc_id: str, update: Dict) -> bool:
        oid = self._to_object_id(doc_id)
        if not oid:
            return False
        try:
            result = self.collection.update_one({"_id": oid}, {"$set": update})
            return result.modified_count > 0
        except Exception as e:
            logger.error(f"[{self.collection_name}] update_by_id({doc_id}): {e}")
            return False

    def update_one(self, query: Dict, update: Dict) -> bool:
        try:
            result = self.collection.update_one(query, {"$set": update})
            return result.modified_count > 0
        except Exception as e:
            logger.error(f"[{self.collection_name}] update_one: {e}")
            return False

    def delete_by_id(self, doc_id: str) -> bool:
        oid = self._to_object_id(doc_id)
        if not oid:
            return False
        try:
            result = self.collection.delete_one({"_id": oid})
            return result.deleted_count > 0
        except Exception as e:
            logger.error(f"[{self.collection_name}] delete_by_id({doc_id}): {e}")
            return False

    def count(self, query: Dict = None) -> int:
        try:
            return self.collection.count_documents(query or {})
        except Exception as e:
            logger.error(f"[{self.collection_name}] count: {e}")
            return 0
