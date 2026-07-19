"""
Auth Blueprint
Handles login, logout, registration, and CSRF token.

Security fixes applied:
  V3  — Rate limiting on login (10/min) and register (5/min) per IP
  V8  — register() no longer leaks internal exception messages to client
"""
import logging

from flask import Blueprint, request, session

from app.middleware.auth import require_csrf
from app.middleware.rate_limiter import get_limiter
from app.repositories import ActivityRepository
from app.security import SecurityManager
from app.services import AuthService, UserService
from app.utils.exceptions import AppError
from app.utils.response import APIResponse
from app.validators import RequestValidator

logger = logging.getLogger(__name__)

bp = Blueprint("auth", __name__)

# Lazy singletons — instantiated once per worker
_auth_svc: AuthService       = None
_user_svc: UserService       = None
_acts: ActivityRepository    = None


def _svcs():
    global _auth_svc, _user_svc, _acts
    if _auth_svc is None:
        _auth_svc = AuthService()
        _user_svc = UserService()
        _acts     = ActivityRepository()
    return _auth_svc, _user_svc, _acts


# ── CSRF token ────────────────────────────────────────────────────────

@bp.route("/api/csrf-token", methods=["GET"])
def csrf_token():
    token = session.get("csrf_token")
    if not token:
        token = SecurityManager.generate_csrf_token()
        session["csrf_token"] = token
    return APIResponse.success("CSRF token issued", {"csrf_token": token})


# ── Login ─────────────────────────────────────────────────────────────
# V3 FIX: 10 attempts per minute per IP — brute-force protection

@bp.route("/api/login", methods=["POST"])
@bp.route("/api/auth/login", methods=["POST"])
def login():
    # Apply rate limit lazily so the limiter is always initialised
    get_limiter().limit("10 per minute")(lambda: None)()

    auth_svc, _, acts = _svcs()

    data = RequestValidator.json(request)
    if not data:
        return APIResponse.error("Invalid JSON body", 400)
    if not RequestValidator.has_fields(data, ["email", "password"]):
        return APIResponse.error("Email and password are required", 400)

    user = auth_svc.authenticate(data["email"], data["password"])
    if not user:
        # Identical message for both "user not found" and "wrong password"
        # prevents user-enumeration attacks
        return APIResponse.error("Invalid email or password", 401)

    csrf = auth_svc.create_session(user)
    acts.log(
        user["id"], "login",
        {"ip": request.remote_addr},
        request.remote_addr,
        request.headers.get("User-Agent", ""),
    )
    return APIResponse.success("Login successful", {
        "user":       user,
        "csrf_token": csrf,
    })


# ── Logout ────────────────────────────────────────────────────────────

@bp.route("/api/logout", methods=["POST"])
@bp.route("/api/auth/logout", methods=["POST"])
@require_csrf()
def logout():
    logger.info("[AUTH] DEBUG: Backend /api/logout reached!")
    auth_svc, _, acts = _svcs()
    user_id = session.get("user_id")
    if user_id:
        acts.log(user_id, "logout")
    auth_svc.destroy_session()
    logger.info("[AUTH] DEBUG: Session destroyed. Returning success response.")
    return APIResponse.success("Logged out successfully")


# ── Register ──────────────────────────────────────────────────────────
# V3 FIX: 5 attempts per minute per IP — account-creation spam protection
# V8 FIX: Internal exception details are never sent to the client

@bp.route("/api/register", methods=["POST"])
@bp.route("/api/auth/register", methods=["POST"])
def register():
    get_limiter().limit("5 per minute")(lambda: None)()

    _, user_svc, _ = _svcs()

    data = RequestValidator.json(request)
    if not data:
        return APIResponse.error("Invalid JSON body", 400)

    try:
        user = user_svc.register(data, request.remote_addr)
        return APIResponse.success("User registered successfully",
                                   {"user": user}, 201)
    except AppError as exc:
        # AppError subclasses (ValidationError, ConflictError) have
        # safe, user-facing messages — safe to return directly
        return APIResponse.error(exc.message, exc.status)
    except Exception:
        # V8 FIX: Log the real error internally; return a generic message
        logger.exception("Unexpected error during registration")
        return APIResponse.error("Registration failed. Please try again.", 500)
