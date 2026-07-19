"""
Centralised error handlers.
Any code in the app can raise AppError (or a subclass) and this
handler converts it to the correct JSON response automatically.
"""
import logging
import traceback

from flask import Flask, jsonify, request
from werkzeug.exceptions import HTTPException

from app.utils.exceptions import AppError
from app.utils.response import APIResponse

logger = logging.getLogger(__name__)


def register_error_handlers(app: Flask) -> None:

    # ── Custom application errors ──────────────────────────────────────
    @app.errorhandler(AppError)
    def handle_app_error(err: AppError):
        logger.warning("AppError [%s]: %s", err.code, err.message)
        return APIResponse.error(err.message, err.status, err.code)

    # ── Werkzeug HTTP exceptions (404, 405, …) ─────────────────────────
    @app.errorhandler(HTTPException)
    def handle_http(err: HTTPException):
        if _is_api():
            return APIResponse.error(err.description, err.code)
        return err.description, err.code

    # ── Catch-all ─────────────────────────────────────────────────────
    @app.errorhandler(Exception)
    def handle_unexpected(err: Exception):
        logger.error("Unhandled exception: %s\n%s", err, traceback.format_exc())
        if _is_api():
            return APIResponse.error("An unexpected error occurred", 500,
                                     "INTERNAL_ERROR")
        return "Internal Server Error", 500


def _is_api() -> bool:
    return request.path.startswith("/api/")
