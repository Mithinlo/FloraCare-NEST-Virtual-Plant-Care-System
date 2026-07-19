"""
Rate limiting middleware.
Uses flask-limiter with in-memory storage by default.
Set RATE_LIMIT_STORAGE_URI=redis://... for distributed deployments.

Limits applied:
  - Login:    10 attempts / minute per IP  (brute-force protection)
  - Register: 5  attempts / minute per IP  (account-creation spam)
  - API:      200 requests / minute per IP (general abuse protection)
"""
import os
import logging

from flask import Flask, jsonify
from flask_limiter import Limiter
from flask_limiter.util import get_remote_address

logger = logging.getLogger(__name__)

# Module-level limiter — initialised in setup_rate_limiter()
limiter: Limiter = None


def setup_rate_limiter(app: Flask) -> Limiter:
    """Initialise and attach the rate limiter to the Flask app."""
    global limiter

    storage_uri = os.getenv("RATE_LIMIT_STORAGE_URI", "memory://")

    limiter = Limiter(
        key_func=get_remote_address,
        app=app,
        default_limits=["200 per minute"],
        storage_uri=storage_uri,
        # Return JSON on rate-limit errors (not HTML)
        on_breach=_handle_rate_limit_exceeded,
    )

    logger.info("Rate limiter initialised [storage=%s]", storage_uri)
    return limiter


def _handle_rate_limit_exceeded(e):
    """Return a consistent JSON 429 response."""
    return jsonify({
        "success":    False,
        "error":      "Too many requests. Please slow down.",
        "error_code": "RATE_LIMIT_EXCEEDED",
        "retry_after": e.description,
    }), 429


def get_limiter() -> Limiter:
    """Return the module-level limiter instance."""
    if limiter is None:
        raise RuntimeError("Rate limiter not initialised — call setup_rate_limiter() first")
    return limiter
