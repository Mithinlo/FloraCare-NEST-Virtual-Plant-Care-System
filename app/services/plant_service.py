"""
PlantService — plant creation, listing, and search.
"""
import logging
from typing import Dict, List, Optional

from app.repositories import PlantRepository, NurseryRepository, ActivityRepository
from app.validators import InputValidator
from app.utils.exceptions import ValidationError, ForbiddenError, NotFoundError

logger = logging.getLogger(__name__)


class PlantService:

    def __init__(self):
        self._plants    = PlantRepository()
        self._nurseries = NurseryRepository()
        self._acts      = ActivityRepository()

    def create(self, data: Dict, owner_id: str) -> str:
        """Create plant. Returns plant_id. Raises on failure."""
        # Align quantity and stock interchangeably
        if "quantity" in data and "stock" not in data:
            data["stock"] = data["quantity"]
        elif "stock" in data and "quantity" not in data:
            data["quantity"] = data["stock"]

        ok, msg = InputValidator.require_fields(
            data, ["name", "category", "price", "stock", "nursery_id"]
        )
        if not ok:
            raise ValidationError(msg)

        data = InputValidator.sanitize(data)

        nursery = self._nurseries.find_by_id(data["nursery_id"])
        if not nursery or nursery.get("owner_id") != owner_id:
            raise ForbiddenError("You can only add plants to your own nursery")

        try:
            data["price"] = float(data["price"])
            data["stock"] = int(data["stock"])
            data["quantity"] = data["stock"]
        except (ValueError, TypeError):
            raise ValidationError("Price and stock must be valid numbers")

        if data["price"] <= 0:
            raise ValidationError("Price must be greater than 0")
        if data["stock"] < 0:
            raise ValidationError("Quantity/Stock cannot be negative")

        # Validate images length (1 to 10)
        images = data.get("images", [])
        if not isinstance(images, list):
            raise ValidationError("Images must be an array")
        if not images:
            raise ValidationError("At least one plant image is required")
        if len(images) > 10:
            raise ValidationError("Cannot upload more than 10 images per plant")

        data["owner_id"] = owner_id
        plant_id = self._plants.create_plant(data)
        if not plant_id:
            raise RuntimeError("Failed to create plant")

        self._acts.log(owner_id, "plant_created",
                       {"plant_id": plant_id, "name": data["name"]})
        return plant_id

    # ── helpers ──────────────────────────────────────────────────────────
    def _enrich_plants(self, plants: List[Dict]) -> List[Dict]:
        """Attach nursery_name to each plant dict for frontend display."""
        nursery_cache: Dict[str, str] = {}
        for plant in plants:
            nid = plant.get("nursery_id", "")
            if nid and nid not in nursery_cache:
                n = self._nurseries.find_by_id(nid)
                nursery_cache[nid] = n.get("name", "") if n else ""
            plant["nursery_name"] = nursery_cache.get(nid, "")
            # Ensure quantity mirrors stock for frontend
            if "stock" in plant and "quantity" not in plant:
                plant["quantity"] = plant["stock"]
            elif "quantity" in plant and "stock" not in plant:
                plant["stock"] = plant["quantity"]
        return plants

    def get_detail(self, plant_id: str) -> Optional[Dict]:
        """Return a single plant enriched with nursery data and related plants."""
        plant = self._plants.find_by_id(plant_id)
        if not plant:
            return None
        nid = plant.get("nursery_id", "")
        nursery = self._nurseries.find_by_id(nid) if nid else {}
        plant["nursery_name"]     = nursery.get("name", "Unknown Nursery")
        plant["nursery_location"] = nursery.get("location", "")
        plant["nursery_phone"]    = nursery.get("phone", "")
        plant["nursery_email"]    = nursery.get("email", "")
        plant["nursery_hours"]    = nursery.get("business_hours", {})
        plant["nursery_logo"]     = nursery.get("logo", "")
        # Related plants from same nursery (excluding self)
        all_in_nursery = self._plants.find_by_nursery(nid)
        related = [p for p in all_in_nursery if str(p.get("_id")) != str(plant_id)][:4]
        plant["related_plants"] = self._enrich_plants(related)
        # Stock alignment
        if "stock" in plant and "quantity" not in plant:
            plant["quantity"] = plant["stock"]
        return plant

    def get_list(self, nursery_id: str = None, limit: int = 0, skip: int = 0) -> List[Dict]:
        if nursery_id:
            plants = self._plants.find_by_nursery(nursery_id, limit, skip)
        else:
            plants = self._plants.find_available(limit, skip)
        return self._enrich_plants(plants)

    def search(self, query: str = None, category: str = None,
               max_price: float = None, limit: int = 0, skip: int = 0) -> List[Dict]:
        safe_q = InputValidator.sanitize_search(query) if query else None
        plants = self._plants.search(safe_q, category, max_price, limit, skip)
        return self._enrich_plants(plants)

    def update(self, plant_id: str, data: Dict, owner_id: str) -> None:
        plant = self._plants.find_by_id(plant_id)
        if not plant:
            raise NotFoundError("Plant not found")
        if plant.get("owner_id") != owner_id:
            raise ForbiddenError("You can only edit your own plants")

        # Align quantity and stock interchangeably
        if "quantity" in data:
            data["stock"] = data["quantity"]
        elif "stock" in data:
            data["quantity"] = data["stock"]

        data = InputValidator.sanitize(data)

        if "price" in data:
            try:
                data["price"] = float(data["price"])
                if data["price"] <= 0:
                    raise ValidationError("Price must be greater than 0")
            except (ValueError, TypeError):
                raise ValidationError("Price must be a valid number")

        if "stock" in data:
            try:
                data["stock"] = int(data["stock"])
                data["quantity"] = data["stock"]
                if data["stock"] < 0:
                    raise ValidationError("Quantity/Stock cannot be negative")
            except (ValueError, TypeError):
                raise ValidationError("Quantity/Stock must be a valid number")

        if "images" in data:
            images = data["images"]
            if not isinstance(images, list):
                raise ValidationError("Images must be an array")
            if not images:
                raise ValidationError("At least one plant image is required")
            if len(images) > 10:
                raise ValidationError("Cannot upload more than 10 images per plant")

        # Strip fields that shouldn't be updated
        data.pop("owner_id", None)
        data.pop("nursery_id", None)
        data.pop("_id", None)
        data.pop("created_at", None)

        if not self._plants.update_by_id(plant_id, data):
            raise RuntimeError("Failed to update plant")

        self._acts.log(owner_id, "plant_updated", {"plant_id": plant_id})

    def delete(self, plant_id: str, owner_id: str) -> None:
        plant = self._plants.find_by_id(plant_id)
        if not plant:
            raise NotFoundError("Plant not found")
        if plant.get("owner_id") != owner_id:
            raise ForbiddenError("You can only delete your own plants")

        if not self._plants.delete_by_id(plant_id):
            raise RuntimeError("Failed to delete plant")

        self._acts.log(owner_id, "plant_deleted", {"plant_id": plant_id})
