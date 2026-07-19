"""
Auth decorators — require_auth and require_csrf.

Moved out of src/security.py so the security module only handles
crypto (hashing, tokens) and these decorators live in middleware
where they belong architecturally.
"""
import logging
import secrets
from functools import wraps
from typing import Optional

from flask import jsonify, redirect, request, session, current_app

logger = logging.getLogger(__name__)


def require_auth(role: Optional[str] = None):
    """
    Decorator that enforces authentication and optional role check.

    Usage:
        @bp.route('/api/nurseries', methods=['POST'])
        @require_auth('owner')
        def create_nursery(): ...

    On success, sets request.current_user = {id, email, name, role}.
    On failure, returns 401/403 JSON for API routes or redirects to /login.
    """
    def decorator(f):
        @wraps(f)
        def wrapper(*args, **kwargs):
            if "user_id" not in session:
                logger.warning("[AUTH] Missing user_id in session")
                return _unauth("Authentication required")

            try:
                from app.repositories import UserRepository
                user = UserRepository().find_by_id(session["user_id"])

                if not user:
                    logger.warning("[AUTH] User %s not found in DB", session["user_id"])
                    session.clear()
                    return _unauth("Session expired")

                logger.info("[AUTH] User: %s | Role: %s | Required Role: %s", user.get("email"), user.get("role"), role)
                if role and user.get("role") != role:
                    logger.warning("[AUTH] Forbidden: user role %s does not match required role %s", user.get("role"), role)
                    return _forbidden("Insufficient permissions")

                request.current_user = {
                    "id":    str(user["_id"]),
                    "email": user["email"],
                    "name":  user["name"],
                    "role":  user["role"],
                }
                return f(*args, **kwargs)

            except Exception as exc:
                logger.error("require_auth error: %s", exc)
                session.clear()
                return _unauth("Authentication failed")

        return wrapper
    return decorator


def require_csrf():
    """
    Decorator that validates the X-CSRF-Token header (or csrf_token form field)
    on state-changing requests (POST / PUT / DELETE / PATCH).
    """
    def decorator(f):
        @wraps(f)
        def wrapper(*args, **kwargs):
            if current_app.config.get("WTF_CSRF_ENABLED", True) is False or current_app.config.get("TESTING", False) is True:
                return f(*args, **kwargs)
            if request.method in ("POST", "PUT", "DELETE", "PATCH"):
                token = (
                    request.headers.get("X-CSRF-Token")
                    or request.form.get("csrf_token")
                )
                session_token = session.get("csrf_token")
                
                # Direct unbuffered debug log to absolute path
                with open("c:/Users/bunny/Downloads/Project 2/csrf_debug.log", "a", encoding="utf-8") as f_debug:
                    f_debug.write(f"[CSRF DEBUG] Path: {request.path} | Method: {request.method}\n")
                    f_debug.write(f"  Header:  {token}\n")
                    f_debug.write(f"  Session: {session_token}\n")
                    f_debug.write(f"  Session user: {session.get('user_id')} | role: {session.get('role')}\n")
                    f_debug.flush()
                    import os
                    try:
                        os.fsync(f_debug.fileno())
                    except Exception:
                        pass

                logger.info("[CSRF] Header: %s | Session: %s", token, session_token)
                if not token or not session_token:
                    logger.warning("[CSRF] Validation failed: token missing")
                    return jsonify({"error": "CSRF token missing"}), 403
                if not secrets.compare_digest(session_token, token):
                    logger.warning("[CSRF] Validation failed: token mismatch")
                    return jsonify({"error": "CSRF token invalid"}), 403
            return f(*args, **kwargs)
        return wrapper
    return decorator


# ------------------------------------------------------------------
# Private helpers
# ------------------------------------------------------------------

def _is_api() -> bool:
    return request.path.startswith("/api/")


def _unauth(msg: str):
    if _is_api():
        return jsonify({"success": False, "error": msg}), 401
    return redirect("/login")


def _forbidden(msg: str):
    if _is_api():
        return jsonify({"success": False, "error": msg}), 403
    return redirect("/login")
