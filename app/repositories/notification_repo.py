"""Notification repository."""
import logging
from datetime import datetime
from typing import Dict, List, Optional

from bson import ObjectId

from .base import BaseRepository

logger = logging.getLogger(__name__)


class NotificationRepository(BaseRepository):

    def __init__(self):
        super().__init__("notifications")

    def create(self, user_id: str, title: str, message: str,
               kind: str = "info") -> Optional[str]:
        return self.insert_one({
            "user_id":    user_id,
            "title":      title,
            "message":    message,
            "type":       kind,
            "read":       False,
            "created_at": datetime.now(),
        })

    def get_for_user(self, user_id: str, unread_only: bool = False) -> List[Dict]:
        query: Dict = {"user_id": user_id}
        if unread_only:
            query["read"] = False
        return self.find_many(query, sort=[("created_at", -1)])

    def mark_read(self, notification_id: str) -> bool:
        return self.update_by_id(notification_id, {"read": True})

    def mark_all_read(self, user_id: str) -> bool:
        try:
            result = self.collection.update_many(
                {"user_id": user_id, "read": False},
                {"$set": {"read": True}},
            )
            return result.modified_count > 0
        except Exception as e:
            logger.error(f"mark_all_read({user_id}): {e}")
            return False
