"""
Request / response logger.
Only active in debug mode to avoid log noise in production.
Sensitive fields (password, token, secret) are redacted.
"""
import logging

from flask import Flask, request

logger = logging.getLogger(__name__)

_SENSITIVE = {"password", "token", "secret", "key"}


def register_request_logger(app: Flask) -> None:

    @app.before_request
    def _log_request():
        if not app.debug:
            return
        logger.debug("→ %s %s", request.method, request.path)
        if request.is_json:
            body = request.get_json(silent=True) or {}
            safe = {
                k: "[REDACTED]" if any(s in k.lower() for s in _SENSITIVE) else v
                for k, v in body.items()
            }
            logger.debug("  body: %s", safe)
        if request.args:
            logger.debug("  query: %s", dict(request.args))

    @app.after_request
    def _log_response(response):
        if app.debug:
            logger.debug("← %s", response.status_code)
        return response
