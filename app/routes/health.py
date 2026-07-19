"""
Health check Blueprint  —  GET /health
Used by load balancers, Docker HEALTHCHECK, and monitoring tools.
"""
from datetime import datetime

from flask import Blueprint

from app.utils.response import APIResponse

bp = Blueprint("health", __name__)


@bp.route("/health", methods=["GET"])
def health():
    from app.db import db_manager
    from app import _payment_manager, _socketio

    try:
        db_manager.get_collection("users").count_documents({})
        db_status = "connected"
    except Exception:
        db_status = "error"

    from app.config import config
    return APIResponse.success("OK", {
        "status":    "healthy" if db_status == "connected" else "degraded",
        "timestamp": datetime.now().isoformat(),
        "database":  db_status,
        "payments":  "enabled" if _payment_manager else "disabled",
        "websocket": "enabled" if _socketio else "disabled",
        "version":   "3.0.0",
        "env":       config.flask_env,
    })
