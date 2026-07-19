"""
OrderService — order creation, status updates, and statistics.
"""
import logging
from typing import Dict, List, Tuple

from app.repositories import (
    OrderRepository, PlantRepository, NurseryRepository,
    NotificationRepository, ActivityRepository,
)
from app.validators import InputValidator
from app.utils.exceptions import (
    ValidationError, NotFoundError, ForbiddenError,
)

logger = logging.getLogger(__name__)

_VALID_STATUSES = {
    "pending", "accepted", "rejected",
    "processing", "completed", "cancelled",
}


class OrderService:

    def __init__(self):
        self._orders    = OrderRepository()
        self._plants    = PlantRepository()
        self._nurseries = NurseryRepository()
        self._notifs    = NotificationRepository()
        self._acts      = ActivityRepository()

    # ------------------------------------------------------------------
    # Create
    # ------------------------------------------------------------------

    def create(self, data: Dict, customer_id: str) -> str:
        """Place an order. Returns order_id. Raises on failure."""
        ok, msg = InputValidator.require_fields(data, ["plant_id", "nursery_id", "quantity"])
        if not ok:
            raise ValidationError(msg)

        data = InputValidator.sanitize(data)

        try:
            qty = int(data["quantity"])
            if qty <= 0:
                raise ValueError
        except (ValueError, TypeError):
            raise ValidationError("Quantity must be a positive integer")

        plant = self._plants.find_by_id(data["plant_id"])
        if not plant:
            raise NotFoundError("Plant not found")

        if plant["stock"] < qty:
            raise ValidationError(
                f"Insufficient stock. Available: {plant['stock']}"
            )

        nursery = self._nurseries.find_by_id(data["nursery_id"])
        if not nursery:
            raise NotFoundError("Nursery not found")

        unit_price  = float(plant["price"])
        total_price = unit_price * qty

        order_id = self._orders.create_order({
            "customer_id":         customer_id,
            "plant_id":            data["plant_id"],
            "nursery_id":          data["nursery_id"],
            "plant_name":          plant["name"],
            "nursery_name":        nursery["name"],
            "quantity":            qty,
            "unit_price":          unit_price,
            "total_price":         total_price,
            "message":             data.get("message", ""),
            "delivery_address":    data.get("delivery_address", ""),
            "special_instructions": data.get("special_instructions", ""),
        })
        if not order_id:
            raise RuntimeError("Failed to create order")

        # Reserve stock atomically
        self._plants.increment_stock(data["plant_id"], -qty)

        self._acts.log(customer_id, "order_created", {
            "order_id":    order_id,
            "plant_name":  plant["name"],
            "total_price": total_price,
        })
        self._notifs.create(
            nursery["owner_id"],
            "New Order Received",
            f"New order for {plant['name']} from a customer",
        )
        return order_id

    # ------------------------------------------------------------------
    # Read
    # ------------------------------------------------------------------

    def get_for_user(self, user_id: str, role: str, limit: int = 0, skip: int = 0) -> List[Dict]:
        if role == "customer":
            return self._orders.find_by_customer(user_id, limit, skip)
        if role == "owner":
            nurseries   = self._nurseries.find_by_owner(user_id)
            nursery_ids = [n["_id"] for n in nurseries]
            return self._orders.find_by_nursery_ids(nursery_ids, limit, skip)
        # admin — all orders
        return self._orders.find_many(sort=[("created_at", -1)], limit=limit, skip=skip)

    def get_statistics(self, user_id: str, role: str) -> Dict:
        if role == "customer":
            query = {"customer_id": user_id}
        elif role == "owner":
            nurseries   = self._nurseries.find_by_owner(user_id)
            nursery_ids = [n["_id"] for n in nurseries]
            query = {"nursery_id": {"$in": nursery_ids}}
        else:
            query = {}
        return self._orders.get_statistics(query)

    def get_owner_statistics(self, owner_id: str) -> Dict:
        nurseries   = self._nurseries.find_by_owner(owner_id)
        nursery_ids = [n["_id"] for n in nurseries]
        query = {"nursery_id": {"$in": nursery_ids}}
        return self._orders.get_owner_statistics(query)

    # ------------------------------------------------------------------
    # Update
    # ------------------------------------------------------------------

    def update_status(self, order_id: str, status: str,
                      user_id: str, role: str) -> None:
        """Update order status. Raises on auth failure or bad status."""
        if status not in _VALID_STATUSES:
            raise ValidationError(
                f"Invalid status. Must be one of: {', '.join(sorted(_VALID_STATUSES))}"
            )

        order = self._orders.find_by_id(order_id)
        if not order:
            raise NotFoundError("Order not found")

        # Authorisation
        if role == "customer" and order["customer_id"] != user_id:
            raise ForbiddenError("You cannot modify this order")
        if role == "owner":
            nursery = self._nurseries.find_by_id(order["nursery_id"])
            if not nursery or nursery.get("owner_id") != user_id:
                raise ForbiddenError("You cannot modify this order")

        if not self._orders.update_status(order_id, status):
            raise RuntimeError("Failed to update order status")

        self._acts.log(user_id, "order_status_updated",
                       {"order_id": order_id, "status": status})

        # Side-effects per status
        if status == "accepted":
            self._notifs.create(
                order["customer_id"], "Order Accepted",
                f"Your order for {order['plant_name']} has been accepted",
            )
        elif status == "rejected":
            self._plants.increment_stock(order["plant_id"], order["quantity"])
            self._notifs.create(
                order["customer_id"], "Order Rejected",
                f"Your order for {order['plant_name']} has been rejected",
            )
        elif status == "cancelled":
            # Restore stock when customer cancels a pending order
            if order.get("status") == "pending":
                self._plants.increment_stock(order["plant_id"], order["quantity"])
            self._notifs.create(
                order.get("nursery_owner_id", order["customer_id"]),
                "Order Cancelled",
                f"Order for {order['plant_name']} was cancelled by the customer",
            )
