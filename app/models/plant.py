"""Plant domain model."""
from dataclasses import dataclass, field
from datetime import datetime
from typing import Optional, List


@dataclass
class PlantModel:
    name: str
    category: str
    price: float
    stock: int
    nursery_id: str
    owner_id: str = ""
    scientific_name: str = ""
    description: str = ""
    care_level: str = "medium"          # easy | medium | hard
    light_requirements: str = ""
    water_frequency: str = ""
    image_url: str = ""
    multiple_images: List[str] = field(default_factory=list)
    id: Optional[str] = None
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None
