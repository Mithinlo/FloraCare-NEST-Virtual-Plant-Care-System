"""
Users Blueprint  —  /api/user
Profile and notification endpoints.
"""
import logging

from flask import Blueprint, request

from app.middleware.auth import require_auth, require_csrf
from app.repositories import NotificationRepository
from app.services import UserService
from app.utils.response import APIResponse

logger = logging.getLogger(__name__)

bp = Blueprint("users", __name__)

_user_svc: UserService = None
_notifs: NotificationRepository = None


def _svcs():
    global _user_svc, _notifs
    if _user_svc is None:
        _user_svc = UserService()
        _notifs   = NotificationRepository()
    return _user_svc, _notifs


# ── GET /api/user/profile ─────────────────────────────────────────────

@bp.route("/api/user/profile", methods=["GET"])
@require_auth()
def get_profile():
    user_svc, _ = _svcs()
    profile = user_svc.get_profile(request.current_user["id"])
    if not profile:
        return APIResponse.error("Profile not found", 404)
    return APIResponse.success("Profile retrieved", profile)


# ── GET /api/user/notifications ───────────────────────────────────────

@bp.route("/api/user/notifications", methods=["GET"])
@require_auth()
def get_notifications():
    _, notifs = _svcs()
    unread_only = request.args.get("unread_only", "false").lower() == "true"
    data = notifs.get_for_user(request.current_user["id"], unread_only)
    return APIResponse.success("Notifications retrieved", data)


# ── PUT /api/user/notifications/<id>/read ────────────────────────────

@bp.route("/api/user/notifications/<notification_id>/read", methods=["PUT"])
@require_auth()
@require_csrf()
def mark_notification_read(notification_id: str):
    _, notifs = _svcs()
    ok = notifs.mark_read(notification_id)
    if not ok:
        return APIResponse.error("Notification not found or already read", 400)
    return APIResponse.success("Notification marked as read")


# ── POST /api/notifications/mark-all-read ────────────────────────────
# Called by realtime.js markAllAsRead()

@bp.route("/api/notifications/mark-all-read", methods=["POST"])
@require_auth()
@require_csrf()
def mark_all_read():
    _, notifs = _svcs()
    notifs.mark_all_read(request.current_user["id"])
    return APIResponse.success("All notifications marked as read")


# ── PUT /api/user/profile ─────────────────────────────────────────────

@bp.route("/api/user/profile", methods=["PUT"])
@require_auth()
@require_csrf()
def update_profile():
    user_svc, _ = _svcs()
    data = request.get_json() or {}
    print("DEBUG DATA:", data, flush=True)
    try:
        user_svc.update_profile(request.current_user["id"], data)
        return APIResponse.success("Profile updated successfully")
    except Exception as exc:
        return APIResponse.error(str(exc), 400)


# ── PUT /api/user/password ────────────────────────────────────────────

@bp.route("/api/user/password", methods=["PUT"])
@require_auth()
@require_csrf()
def update_password():
    user_svc, _ = _svcs()
    data = request.get_json() or {}
    try:
        user_svc.update_password(
            request.current_user["id"],
            data.get("old_password"),
            data.get("new_password")
        )
        return APIResponse.success("Password changed successfully")
    except Exception as exc:
        return APIResponse.error(str(exc), 400)
