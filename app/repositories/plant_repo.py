"""Plant repository."""
import logging
from datetime import datetime
from typing import Dict, List, Optional

from bson import ObjectId

from .base import BaseRepository

logger = logging.getLogger(__name__)


class PlantRepository(BaseRepository):

    def __init__(self):
        super().__init__("plants")

    def create_plant(self, data: Dict) -> Optional[str]:
        data["created_at"] = datetime.now()
        data["updated_at"] = datetime.now()
        return self.insert_one(data)

    def find_by_nursery(self, nursery_id: str, limit: int = 0, skip: int = 0) -> List[Dict]:
        return self.find_many({"nursery_id": nursery_id}, limit=limit, skip=skip)

    def find_available(self, limit: int = 0, skip: int = 0) -> List[Dict]:
        """Plants with stock > 0, sorted by name."""
        return self.find_many({"stock": {"$gt": 0}}, sort=[("name", 1)], limit=limit, skip=skip)

    def increment_stock(self, plant_id: str, delta: int) -> bool:
        """
        Atomically adjust stock by `delta` (negative to decrement).
        Uses $inc so concurrent requests don't race.
        """
        oid = self._to_object_id(plant_id)
        if not oid:
            return False
        try:
            result = self.collection.update_one(
                {"_id": oid},
                {
                    "$inc": {"stock": delta},
                    "$set": {"updated_at": datetime.now()},
                },
            )
            return result.modified_count > 0
        except Exception as e:
            logger.error(f"increment_stock({plant_id}, {delta}): {e}")
            return False

    def search(self, query: str = None, category: str = None,
               max_price: float = None, limit: int = 0, skip: int = 0) -> List[Dict]:
        """Full-text-style search with optional category and price filters."""
        filt: Dict = {}
        if query:
            filt["$or"] = [
                {"name":            {"$regex": query, "$options": "i"}},
                {"description":     {"$regex": query, "$options": "i"}},
                {"scientific_name": {"$regex": query, "$options": "i"}},
            ]
        if category:
            filt["category"] = category
        if max_price is not None:
            filt["price"] = {"$lte": max_price}
        return self.find_many(filt, sort=[("name", 1)], limit=limit, skip=skip)
