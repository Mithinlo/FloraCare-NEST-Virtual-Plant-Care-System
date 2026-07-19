"""Nursery domain model."""
from dataclasses import dataclass, field
from datetime import datetime
from typing import Optional, List


@dataclass
class NurseryModel:
    name: str
    description: str
    location: str
    phone: str
    owner_id: str
    email: str = ""
    specialties: str = ""
    cover_image: str = ""
    logo: str = ""
    gallery_images: List[str] = field(default_factory=list)
    contact_information: str = ""
    id: Optional[str] = None
    plant_count: int = 0
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None
