"""User repository."""
from datetime import datetime
from typing import Dict, List, Optional

from bson import ObjectId

from .base import BaseRepository


class UserRepository(BaseRepository):

    def __init__(self):
        super().__init__("users")

    def create_user(self, data: Dict) -> Optional[str]:
        data["created_at"] = datetime.now()
        data["updated_at"] = datetime.now()
        return self.insert_one(data)

    def find_by_email(self, email: str) -> Optional[Dict]:
        return self.find_one({"email": email.lower().strip()})

    def update_user(self, user_id: str, data: Dict) -> bool:
        data["updated_at"] = datetime.now()
        return self.update_by_id(user_id, data)

    def get_by_role(self, role: str) -> List[Dict]:
        return self.find_many({"role": role})
