"""Order domain model."""
from dataclasses import dataclass
from datetime import datetime
from typing import Optional


@dataclass
class OrderModel:
    customer_id: str
    plant_id: str
    nursery_id: str
    plant_name: str
    nursery_name: str
    quantity: int
    unit_price: float
    total_price: float
    status: str = "pending"
    payment_status: str = "pending"
    message: str = ""
    delivery_address: str = ""
    special_instructions: str = ""
    id: Optional[str] = None
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None

    VALID_STATUSES = {
        "pending", "accepted", "rejected",
        "processing", "completed", "cancelled",
    }
