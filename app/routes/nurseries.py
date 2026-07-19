"""
Nurseries Blueprint  —  /api/nurseries
"""
import logging

from flask import Blueprint, request

from app.middleware.auth import require_auth, require_csrf
from app.services import NurseryService
from app.utils.response import APIResponse
from app.validators import RequestValidator

logger = logging.getLogger(__name__)

bp = Blueprint("nurseries", __name__)

_svc: NurseryService = None


def _get_svc() -> NurseryService:
    global _svc
    if _svc is None:
        _svc = NurseryService()
    return _svc


# ── GET /api/nurseries ────────────────────────────────────────────────

@bp.route("/api/nurseries", methods=["GET"])
def get_nurseries():
    try:
        limit = int(request.args.get("limit", 0))
        skip = int(request.args.get("skip", 0))
        nurseries = _get_svc().get_all(limit, skip)
        return APIResponse.success("Nurseries retrieved", nurseries)
    except Exception as exc:
        logger.error("get_nurseries: %s", exc)
        return APIResponse.error("Failed to retrieve nurseries", 500)


# ── GET /api/nurseries/mine  (owner's own nurseries) ──────────────────

@bp.route("/api/nurseries/mine", methods=["GET"])
@require_auth("owner")
def get_my_nurseries():
    """Return only the nurseries owned by the authenticated owner."""
    try:
        limit = int(request.args.get("limit", 0))
        skip = int(request.args.get("skip", 0))
        nurseries = _get_svc().get_by_owner(request.current_user["id"], limit, skip)
        return APIResponse.success("Your nurseries retrieved", nurseries)
    except Exception as exc:
        logger.error("get_my_nurseries: %s", exc)
        return APIResponse.error("Failed to retrieve your nurseries", 500)


# ── GET /api/nurseries/<id> ───────────────────────────────────────────

@bp.route("/api/nurseries/<nursery_id>", methods=["GET"])
def get_nursery(nursery_id: str):
    try:
        nursery = _get_svc().get_detail(nursery_id)
        if not nursery:
            return APIResponse.error("Nursery not found", 404)
        return APIResponse.success("Nursery retrieved", nursery)
    except Exception as exc:
        logger.error("get_nursery(%s): %s", nursery_id, exc)
        return APIResponse.error("Failed to retrieve nursery", 500)


# ── POST /api/nurseries ───────────────────────────────────────────────

@bp.route("/api/nurseries", methods=["POST"])
@require_auth("owner")
@require_csrf()
def create_nursery():
    data = RequestValidator.json(request)
    if not data:
        return APIResponse.error("Invalid JSON body", 400)
    try:
        nursery_id = _get_svc().create(data, request.current_user["id"])
        return APIResponse.success("Nursery created", {"nursery_id": nursery_id}, 201)
    except Exception as exc:
        return APIResponse.error(str(exc), 400)


# ── PUT /api/nurseries/<id> ───────────────────────────────────────────

@bp.route("/api/nurseries/<nursery_id>", methods=["PUT"])
@require_auth("owner")
@require_csrf()
def update_nursery(nursery_id: str):
    data = RequestValidator.json(request)
    if not data:
        return APIResponse.error("Invalid JSON body", 400)
    try:
        _get_svc().update(nursery_id, data, request.current_user["id"])
        return APIResponse.success("Nursery updated")
    except Exception as exc:
        return APIResponse.error(str(exc), 400)


# ── DELETE /api/nurseries/<id> ────────────────────────────────────────

@bp.route("/api/nurseries/<nursery_id>", methods=["DELETE"])
@require_auth("owner")
@require_csrf()
def delete_nursery(nursery_id: str):
    try:
        _get_svc().delete(nursery_id, request.current_user["id"])
        return APIResponse.success("Nursery deleted successfully")
    except Exception as exc:
        return APIResponse.error(str(exc), 400)
