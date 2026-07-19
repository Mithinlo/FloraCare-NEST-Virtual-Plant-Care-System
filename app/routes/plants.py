"""
Plants Blueprint  —  /api/plants
"""
import logging

from flask import Blueprint, request

from app.middleware.auth import require_auth, require_csrf
from app.services import PlantService
from app.utils.response import APIResponse
from app.validators import RequestValidator

logger = logging.getLogger(__name__)

bp = Blueprint("plants", __name__)

_svc: PlantService = None


def _get_svc() -> PlantService:
    global _svc
    if _svc is None:
        _svc = PlantService()
    return _svc


# ── GET /api/plants ───────────────────────────────────────────────────

@bp.route("/api/plants", methods=["GET"])
def get_plants():
    try:
        nursery_id = request.args.get("nursery_id")
        limit = int(request.args.get("limit", 0))
        skip = int(request.args.get("skip", 0))
        plants = _get_svc().get_list(nursery_id, limit, skip)
        return APIResponse.success("Plants retrieved", plants)
    except Exception as exc:
        logger.error("get_plants: %s", exc)
        return APIResponse.error("Failed to retrieve plants", 500)


# ── GET /api/plants/search ────────────────────────────────────────────

@bp.route("/api/plants/search", methods=["GET"])
def search_plants():
    try:
        query    = request.args.get("q", "")
        category = request.args.get("category")
        raw_price = request.args.get("max_price")

        max_price = None
        if raw_price:
            try:
                max_price = float(raw_price)
            except ValueError:
                return APIResponse.error("max_price must be a number", 400)
                
        limit = int(request.args.get("limit", 0))
        skip = int(request.args.get("skip", 0))

        plants = _get_svc().search(query, category, max_price, limit, skip)
        return APIResponse.success("Search completed", plants)
    except Exception as exc:
        logger.error("search_plants: %s", exc)
        return APIResponse.error("Failed to search plants", 500)


# ── POST /api/plants ──────────────────────────────────────────────────

@bp.route("/api/plants", methods=["POST"])
@require_auth("owner")
@require_csrf()
def create_plant():
    data = RequestValidator.json(request)
    if not data:
        return APIResponse.error("Invalid JSON body", 400)
    try:
        plant_id = _get_svc().create(data, request.current_user["id"])
        return APIResponse.success("Plant created", {"plant_id": plant_id}, 201)
    except Exception as exc:
        return APIResponse.error(str(exc), 400)


# ── GET /api/plants/<plant_id> ──────────────────────────────────────

@bp.route("/api/plants/<plant_id>", methods=["GET"])
def get_plant(plant_id: str):
    """Return a single plant by ID, enriched with nursery data."""
    try:
        plant = _get_svc().get_detail(plant_id)
        if not plant:
            return APIResponse.error("Plant not found", 404)
        return APIResponse.success("Plant retrieved", plant)
    except Exception as exc:
        logger.error("get_plant(%s): %s", plant_id, exc)
        return APIResponse.error("Failed to retrieve plant", 500)


# ── PUT /api/plants/<plant_id> ────────────────────────────────────────

@bp.route("/api/plants/<plant_id>", methods=["PUT"])
@require_auth("owner")
@require_csrf()
def update_plant(plant_id: str):
    data = RequestValidator.json(request)
    if not data:
        return APIResponse.error("Invalid JSON body", 400)
    try:
        _get_svc().update(plant_id, data, request.current_user["id"])
        return APIResponse.success("Plant updated successfully")
    except Exception as exc:
        return APIResponse.error(str(exc), 400)


# ── DELETE /api/plants/<plant_id> ─────────────────────────────────────

@bp.route("/api/plants/<plant_id>", methods=["DELETE"])
@require_auth("owner")
@require_csrf()
def delete_plant(plant_id: str):
    try:
        _get_svc().delete(plant_id, request.current_user["id"])
        return APIResponse.success("Plant deleted successfully")
    except Exception as exc:
        return APIResponse.error(str(exc), 400)
