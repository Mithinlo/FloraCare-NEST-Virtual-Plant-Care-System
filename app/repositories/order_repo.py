"""Order (request) repository."""
import logging
from datetime import datetime
from typing import Dict, List, Optional

from bson import ObjectId

from .base import BaseRepository

logger = logging.getLogger(__name__)


class OrderRepository(BaseRepository):

    def __init__(self):
        super().__init__("requests")

    def create_order(self, data: Dict) -> Optional[str]:
        data.setdefault("status", "pending")
        data.setdefault("payment_status", "pending")
        data["created_at"] = datetime.now()
        data["updated_at"] = datetime.now()
        return self.insert_one(data)

    def find_by_customer(self, customer_id: str, limit: int = 0, skip: int = 0) -> List[Dict]:
        return self.find_many(
            {"customer_id": customer_id},
            sort=[("created_at", -1)],
            limit=limit,
            skip=skip
        )

    def find_by_nursery_ids(self, nursery_ids: List[str], limit: int = 0, skip: int = 0) -> List[Dict]:
        if not nursery_ids:
            return []
        pipeline = [
            {"$match": {"nursery_id": {"$in": nursery_ids}}},
            {"$sort": {"created_at": -1}}
        ]
        if skip:
            pipeline.append({"$skip": skip})
        if limit:
            pipeline.append({"$limit": limit})
        pipeline.extend([
            {
                "$lookup": {
                    "from": "users",
                    "let": {"cust_id": "$customer_id"},
                    "pipeline": [
                        {"$match": {"$expr": {"$eq": [{"$toString": "$_id"}, "$$cust_id"]}}}
                    ],
                    "as": "customer_info"
                }
            },
            {
                "$unwind": {
                    "path": "$customer_info",
                    "preserveNullAndEmptyArrays": True
                }
            },
            {
                "$addFields": {
                    "customer_name": "$customer_info.name",
                    "customer_email": "$customer_info.email",
                    "customer_phone": "$customer_info.phone"
                }
            },
            {
                "$project": {"customer_info": 0}
            }
        ])
        try:
            return [self._serialize(d) for d in self.collection.aggregate(pipeline)]
        except Exception as e:
            logger.error(f"find_by_nursery_ids: {e}")
            return []

    def update_status(self, order_id: str, status: str,
                      payment_status: str = None) -> bool:
        update: Dict = {"status": status, "updated_at": datetime.now()}
        if payment_status:
            update["payment_status"] = payment_status
        return self.update_by_id(order_id, update)

    def get_statistics(self, query: Dict) -> Dict:
        """
        Single aggregation instead of 3 separate count queries.
        Returns total / pending / completed counts.
        """
        try:
            pipeline = [
                {"$match": query},
                {
                    "$group": {
                        "_id": "$status",
                        "count": {"$sum": 1},
                    }
                },
            ]
            rows = list(self.collection.aggregate(pipeline))
            counts = {r["_id"]: r["count"] for r in rows}
            total = sum(counts.values())
            return {
                "total":     total,
                "pending":   counts.get("pending", 0),
                "completed": counts.get("completed", 0),
            }
        except Exception as e:
            logger.error(f"get_statistics: {e}")
            return {"total": 0, "pending": 0, "completed": 0}

    def get_owner_statistics(self, query: Dict) -> Dict:
        """
        Aggregate total count, dynamic status counts, and total revenue from completed/paid orders.
        """
        try:
            # Group by status to get counts
            pipeline = [
                {"$match": query},
                {
                    "$group": {
                        "_id": "$status",
                        "count": {"$sum": 1},
                    }
                },
            ]
            rows = list(self.collection.aggregate(pipeline))
            counts = {r["_id"]: r["count"] for r in rows}
            total = sum(counts.values())

            # Revenue aggregation (completed or paid)
            rev_pipeline = [
                {"$match": {"$and": [query, {"$or": [{"status": "completed"}, {"payment_status": "paid"}]}]}},
                {
                    "$group": {
                        "_id": None,
                        "revenue": {"$sum": "$total_price"}
                    }
                }
            ]
            rev_rows = list(self.collection.aggregate(rev_pipeline))
            revenue = rev_rows[0]["revenue"] if rev_rows else 0.0

            return {
                "total": total,
                "pending": counts.get("pending", 0),
                "accepted": counts.get("accepted", 0),
                "processing": counts.get("processing", 0),
                "completed": counts.get("completed", 0),
                "cancelled": counts.get("cancelled", 0),
                "rejected": counts.get("rejected", 0),
                "revenue": float(revenue)
            }
        except Exception as e:
            logger.error(f"get_owner_statistics: {e}")
            return {
                "total": 0, "pending": 0, "accepted": 0, "processing": 0,
                "completed": 0, "cancelled": 0, "rejected": 0, "revenue": 0.0
            }
