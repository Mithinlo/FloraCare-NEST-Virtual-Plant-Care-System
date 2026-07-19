"""
Payment Verification Repository
Manages customer UPI screenshots and their approval state.
"""
from datetime import datetime

from app.repositories.base import BaseRepository


class PaymentVerificationRepository(BaseRepository):
    def __init__(self):
        super().__init__("payment_verifications")

    def create_verification(self, order_id: str, customer_id: str, screenshot_url: str) -> str:
        doc = {
            "order_id": order_id,
            "customer_id": customer_id,
            "screenshot_url": screenshot_url,
            "status": "pending",
            "created_at": datetime.utcnow()
        }
        return self.insert_one(doc)
