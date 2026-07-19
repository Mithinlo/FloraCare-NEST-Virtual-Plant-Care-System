"""Nursery repository."""
import logging
from datetime import datetime
from typing import Dict, List, Optional

from .base import BaseRepository

logger = logging.getLogger(__name__)

# Reusable $lookup stage that handles nursery_id stored as STRING in plants
# (MongoDB $lookup requires matching types — _id is ObjectId, nursery_id is str)
def _plant_count_lookup():
    return {
        "$lookup": {
            "from":     "plants",
            "let":      {"nid": {"$toString": "$_id"}},
            "pipeline": [
                {"$match": {"$expr": {"$eq": ["$nursery_id", "$$nid"]}}}
            ],
            "as": "_plants",
        }
    }


class NurseryRepository(BaseRepository):

    def __init__(self):
        super().__init__("nurseries")

    def create_nursery(self, data: Dict) -> Optional[str]:
        data["created_at"] = datetime.now()
        data["updated_at"] = datetime.now()
        return self.insert_one(data)

    def find_by_owner(self, owner_id: str) -> List[Dict]:
        return self.find_many({"owner_id": owner_id})

    def get_all_with_plant_count(self, limit: int = 0, skip: int = 0) -> List[Dict]:
        """
        All nurseries with correct plant counts.
        Uses $toString so ObjectId _id matches string nursery_id in plants.
        """
        try:
            pipeline = [
                _plant_count_lookup(),
                {"$addFields":  {"plant_count": {"$size": "$_plants"}}},
                {"$project":    {"_plants": 0}},
                {"$sort":       {"name": 1}},
            ]
            if skip:
                pipeline.append({"$skip": skip})
            if limit:
                pipeline.append({"$limit": limit})
            docs = list(self.collection.aggregate(pipeline))
            for d in docs:
                d["_id"] = str(d["_id"])
            return docs
        except Exception as e:
            logger.error(f"get_all_with_plant_count: {e}")
            return []

    def get_owner_nurseries_with_plant_count(self, owner_id: str, limit: int = 0, skip: int = 0) -> List[Dict]:
        """
        Owner's nurseries with correct plant counts.
        Uses $toString so ObjectId _id matches string nursery_id in plants.
        """
        try:
            pipeline = [
                {"$match":      {"owner_id": owner_id}},
                _plant_count_lookup(),
                {"$addFields":  {"plant_count": {"$size": "$_plants"}}},
                {"$project":    {"_plants": 0}},
                {"$sort":       {"name": 1}},
            ]
            if skip:
                pipeline.append({"$skip": skip})
            if limit:
                pipeline.append({"$limit": limit})
            docs = list(self.collection.aggregate(pipeline))
            for d in docs:
                d["_id"] = str(d["_id"])
            return docs
        except Exception as e:
            logger.error(f"get_owner_nurseries_with_plant_count: {e}")
            return []
