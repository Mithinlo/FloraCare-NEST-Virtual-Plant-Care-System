"""Activity / audit-log repository."""
import logging
from datetime import datetime
from typing import Dict, List, Optional

from .base import BaseRepository

logger = logging.getLogger(__name__)


class ActivityRepository(BaseRepository):

    def __init__(self):
        super().__init__("activities")

    def log(self, user_id: str, action: str, details: Dict = None,
            ip: str = None, user_agent: str = None) -> Optional[str]:
        return self.insert_one({
            "user_id":    user_id,
            "action":     action,
            "details":    details or {},
            "ip_address": ip,
            "user_agent": user_agent,
            "timestamp":  datetime.now(),
        })

    def get_for_user(self, user_id: str, limit: int = 50) -> List[Dict]:
        return self.find_many(
            {"user_id": user_id},
            sort=[("timestamp", -1)],
            limit=limit,
        )
