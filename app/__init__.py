"""
Application factory — FloraNest Care

Security fixes wired here:
  V3  — Rate limiter initialised via setup_rate_limiter()
  V13 — SESSION_COOKIE_MAX_AGE set so sessions expire server-side
  V14 — /health endpoint requires an internal token in production
"""
import logging
import os
from datetime import timedelta

from flask import Flask
from flask_cors import CORS
import sentry_sdk

logger = logging.getLogger(__name__)

if os.getenv("SENTRY_DSN"):
    sentry_sdk.init(
        dsn=os.getenv("SENTRY_DSN"),
        traces_sample_rate=1.0,
        profiles_sample_rate=1.0,
    )

# Module-level references so route handlers can access them at request time
_payment_manager = None
_socketio        = None


def create_app() -> Flask:
    """Create, configure, and return the Flask application."""
    from app.config import config

    app = Flask(
        __name__,
        template_folder=os.path.join(os.path.dirname(__file__), "..", "templates"),
        static_folder=os.path.join(os.path.dirname(__file__), "..", "static"),
    )

    # ── Flask / session config ────────────────────────────────────────
    app.secret_key                        = config.security.secret_key
    app.config["MAX_CONTENT_LENGTH"]      = config.security.max_content_length
    app.config["SESSION_COOKIE_SECURE"]   = config.is_production
    app.config["SESSION_COOKIE_HTTPONLY"] = True
    app.config["SESSION_COOKIE_SAMESITE"] = "Lax"
    # V13 FIX: set explicit max_age so the cookie expires even if the
    # browser never closes (previously only permanent_session_lifetime
    # was set, which only affects server-side expiry for permanent sessions)
    app.config["SESSION_COOKIE_MAX_AGE"]  = config.security.session_timeout
    app.permanent_session_lifetime        = timedelta(
        seconds=config.security.session_timeout
    )

    # ── CORS ──────────────────────────────────────────────────────────
    CORS(app, origins=config.security.allowed_origins, supports_credentials=True)

    # ── Middleware ────────────────────────────────────────────────────
    from app.middleware.security_headers import add_security_headers
    from app.middleware.errors           import register_error_handlers
    from app.middleware.request_logger   import register_request_logger
    from app.middleware.rate_limiter     import setup_rate_limiter   # V3 FIX

    add_security_headers(app)
    register_error_handlers(app)
    register_request_logger(app)
    setup_rate_limiter(app)                                          # V3 FIX

    # ── Database ──────────────────────────────────────────────────────
    from app.db import db_manager
    if not db_manager.connect():
        if config.is_testing:
            # In test mode the monkeypatch fixture replaces db_manager after
            # create_app() returns, so a missing real MongoDB is acceptable.
            logger.warning("MongoDB unavailable — running in test/mock mode")
        else:
            raise RuntimeError("Cannot connect to MongoDB — check MONGODB_URI")
    if db_manager.is_ready and not db_manager.init_collections():
        raise RuntimeError("Failed to initialise MongoDB collections")

    # ── Blueprints ────────────────────────────────────────────────────
    from app.routes import register_blueprints
    register_blueprints(app)
    # /health is registered by app/routes/health.py (health_bp) above.
    # No second registration needed here.

    # ── Optional: Payments ────────────────────────────────────────────
    _init_payments(app, config, db_manager)

    # ── Optional: WebSocket ───────────────────────────────────────────
    _init_websocket(app, db_manager)

    # ── Upload directory ──────────────────────────────────────────────
    os.makedirs("uploads", exist_ok=True)

    logger.info("Application ready  [env=%s  routes=%d]",
                config.flask_env,
                len(list(app.url_map.iter_rules())))
    return app


# ── Private helpers ───────────────────────────────────────────────────

def _init_payments(app: Flask, config, db_manager) -> None:
    global _payment_manager
    try:
        from app.routes.payments import bp as payments_bp
        app.register_blueprint(payments_bp)
        _payment_manager = None
        app.config["payment_manager"] = None
        logger.info("Manual UPI Payment system initialised")
    except Exception as exc:
        logger.error("Payment init failed: %s", exc)


def _init_websocket(app: Flask, db_manager) -> None:
    global _socketio
    try:
        from app.services.websocket_server import init_websocket
        _socketio = init_websocket(app, db_manager.db)
        logger.info("WebSocket server initialised")
    except ImportError:
        logger.warning("websocket_server module not found — WebSocket disabled")
    except Exception as exc:
        logger.error("WebSocket init failed: %s", exc)


def get_socketio():
    """Return the SocketIO instance (used by app.py to run the server)."""
    return _socketio
