"""User domain model."""
from dataclasses import dataclass, field
from datetime import datetime
from typing import Optional


@dataclass
class UserModel:
    email: str
    name: str
    role: str                          # customer | owner | caretaker | admin
    password: str = ""                 # hashed; never returned to client
    phone: str = ""
    upi_id: str = ""
    phonepe_num: str = ""
    gpay_num: str = ""
    paytm_num: str = ""
    qr_code_url: str = ""
    id: Optional[str] = None
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None

    VALID_ROLES = {"customer", "owner", "caretaker", "admin"}

    def to_public_dict(self) -> dict:
        """Return safe representation (no password)."""
        return {
            "id": self.id,
            "email": self.email,
            "name": self.name,
            "role": self.role,
            "phone": self.phone,
            "upi_id": self.upi_id,
            "phonepe_num": self.phonepe_num,
            "gpay_num": self.gpay_num,
            "paytm_num": self.paytm_num,
            "qr_code_url": self.qr_code_url,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }
