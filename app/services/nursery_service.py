"""
NurseryService — nursery creation, retrieval, and update.
"""
import logging
from datetime import datetime
from typing import Dict, List, Optional

from app.repositories import NurseryRepository, PlantRepository, ActivityRepository
from app.validators import InputValidator
from app.utils.exceptions import ValidationError, ForbiddenError, NotFoundError

logger = logging.getLogger(__name__)


class NurseryService:

    def __init__(self):
        self._nurseries = NurseryRepository()
        self._plants    = PlantRepository()
        self._acts      = ActivityRepository()

    def create(self, data: Dict, owner_id: str) -> str:
        """Create nursery. Returns new nursery_id. Raises on failure."""
        ok, msg = InputValidator.require_fields(data, ["name", "description", "location", "phone"])
        if not ok:
            raise ValidationError(msg)

        data = InputValidator.sanitize(data)

        if not InputValidator.is_valid_phone(data["phone"]):
            raise ValidationError("Invalid phone number format")

        # Removed one-nursery-per-owner limit — owners can have multiple nurseries
        data["owner_id"] = owner_id
        nursery_id = self._nurseries.create_nursery(data)
        if not nursery_id:
            raise RuntimeError("Failed to create nursery")

        self._acts.log(owner_id, "nursery_created",
                       {"nursery_id": nursery_id, "name": data["name"]})
        return nursery_id

    def update(self, nursery_id: str, data: Dict, owner_id: str) -> None:
        """Update nursery fields. Raises ForbiddenError if not owner."""
        nursery = self._nurseries.find_by_id(nursery_id)
        if not nursery:
            raise NotFoundError("Nursery not found")
        if nursery.get("owner_id") != owner_id:
            raise ForbiddenError("You can only edit your own nurseries")

        data = InputValidator.sanitize(data)
        # Don't allow changing owner_id
        data.pop("owner_id", None)
        data["updated_at"] = datetime.now()

        self._nurseries.update_by_id(nursery_id, data)
        self._acts.log(owner_id, "nursery_updated", {"nursery_id": nursery_id})

    def get_all(self, limit: int = 0, skip: int = 0) -> List[Dict]:
        """All nurseries with plant counts and categories count."""
        nurseries = self._nurseries.get_all_with_plant_count(limit, skip)
        for n in nurseries:
            plants = self._plants.find_by_nursery(n["_id"])
            categories = {p.get("category") for p in plants if p.get("category")}
            n["categories_count"] = len(categories)
        return nurseries

    def get_by_owner(self, owner_id: str, limit: int = 0, skip: int = 0) -> List[Dict]:
        """Return only nurseries owned by a specific owner, with plant and categories counts."""
        nurseries = self._nurseries.get_owner_nurseries_with_plant_count(owner_id, limit, skip)
        for n in nurseries:
            plants = self._plants.find_by_nursery(n["_id"])
            categories = {p.get("category") for p in plants if p.get("category")}
            n["categories_count"] = len(categories)
        return nurseries

    def get_detail(self, nursery_id: str) -> Optional[Dict]:
        nursery = self._nurseries.find_by_id(nursery_id)
        if not nursery:
            return None
        plants = self._plants.find_by_nursery(nursery_id)
        nursery["plants"]      = plants
        nursery["plant_count"] = len(plants)
        categories = {p.get("category") for p in plants if p.get("category")}
        nursery["categories_count"] = len(categories)
        return nursery

    def delete(self, nursery_id: str, owner_id: str) -> None:
        """Delete nursery. Raises ForbiddenError if not owner."""
        nursery = self._nurseries.find_by_id(nursery_id)
        if not nursery:
            raise NotFoundError("Nursery not found")
        if nursery.get("owner_id") != owner_id:
            raise ForbiddenError("You can only delete your own nurseries")

        if not self._nurseries.delete_by_id(nursery_id):
            raise RuntimeError("Failed to delete nursery")

        # Also delete all plants in this nursery
        plants = self._plants.find_by_nursery(nursery_id)
        for plant in plants:
            self._plants.delete_by_id(plant["_id"])

        self._acts.log(owner_id, "nursery_deleted", {"nursery_id": nursery_id})
