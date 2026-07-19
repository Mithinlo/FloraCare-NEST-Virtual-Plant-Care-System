"""
Orders Blueprint  —  /api/orders
Also registers legacy /api/requests paths for backward-compat.

Security fixes applied:
  V9 — Exception messages are no longer leaked to the client.
       AppError subclasses (ValidationError, NotFoundError, ForbiddenError)
       have safe user-facing messages; all other exceptions return a generic
       500 message while the real error is logged internally.
"""
import logging

from flask import Blueprint, request

from app.middleware.auth import require_auth, require_csrf
from app.services import OrderService
from app.utils.exceptions import AppError
from app.utils.response import APIResponse
from app.validators import RequestValidator

logger = logging.getLogger(__name__)

bp = Blueprint("orders", __name__)

_svc: OrderService = None


def _get_svc() -> OrderService:
    global _svc
    if _svc is None:
        _svc = OrderService()
    return _svc


# ── GET /api/orders ───────────────────────────────────────────────────

@bp.route("/api/orders",   methods=["GET"])
@bp.route("/api/requests", methods=["GET"])   # legacy
@require_auth()
def get_orders():
    try:
        limit = int(request.args.get("limit", 0))
        skip = int(request.args.get("skip", 0))
        user   = request.current_user
        orders = _get_svc().get_for_user(user["id"], user["role"], limit, skip)
        return APIResponse.success("Orders retrieved", orders)
    except AppError as exc:
        return APIResponse.error(exc.message, exc.status)
    except Exception:
        logger.exception("get_orders failed")
        return APIResponse.error("Failed to retrieve orders", 500)


# ── POST /api/orders ──────────────────────────────────────────────────

@bp.route("/api/orders",   methods=["POST"])
@bp.route("/api/requests", methods=["POST"])  # legacy
@require_auth("customer")
@require_csrf()
def create_order():
    data = RequestValidator.json(request)
    if not data:
        return APIResponse.error("Invalid JSON body", 400)
    try:
        order_id = _get_svc().create(data, request.current_user["id"])
        return APIResponse.success("Order placed", {"order_id": order_id}, 201)
    except AppError as exc:
        return APIResponse.error(exc.message, exc.status)
    except Exception:
        logger.exception("create_order failed")
        return APIResponse.error("Failed to place order", 500)


# ── PUT /api/orders/<id>/status ───────────────────────────────────────

@bp.route("/api/orders/<order_id>/status", methods=["PUT"])
@require_auth()
@require_csrf()
def update_order_status(order_id: str):
    data = RequestValidator.json(request)
    if not data or "status" not in data:
        return APIResponse.error("'status' field is required", 400)
    try:
        user = request.current_user
        _get_svc().update_status(order_id, data["status"],
                                 user["id"], user["role"])
        return APIResponse.success("Order status updated")
    except AppError as exc:
        return APIResponse.error(exc.message, exc.status)
    except Exception:
        logger.exception("update_order_status failed for order %s", order_id)
        return APIResponse.error("Failed to update order status", 500)


# ── GET /api/orders/statistics ────────────────────────────────────────

@bp.route("/api/orders/statistics", methods=["GET"])
@require_auth()
def order_statistics():
    try:
        user  = request.current_user
        stats = _get_svc().get_statistics(user["id"], user["role"])
        return APIResponse.success("Statistics retrieved", stats)
    except AppError as exc:
        return APIResponse.error(exc.message, exc.status)
    except Exception:
        logger.exception("order_statistics failed")
        return APIResponse.error("Failed to retrieve statistics", 500)


# ── GET /api/owner/stats ──────────────────────────────────────────────

@bp.route("/api/owner/stats", methods=["GET"])
@require_auth("owner")
def owner_stats():
    try:
        owner_id = request.current_user["id"]
        stats = _get_svc().get_owner_statistics(owner_id)
        return APIResponse.success("Owner statistics retrieved", stats)
    except AppError as exc:
        return APIResponse.error(exc.message, exc.status)
    except Exception:
        logger.exception("owner_stats failed")
        return APIResponse.error("Failed to retrieve owner stats", 500)
