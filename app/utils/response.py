"""
APIResponse
Single place that formats every JSON response the API returns.
Consistent shape: { success, message, data?, count?, pagination?, error? }
"""
from typing import Any, List, Optional

from flask import jsonify


class APIResponse:

    @staticmethod
    def success(message: str, data: Any = None, status: int = 200):
        body: dict = {"success": True, "message": message}
        if data is not None:
            body["data"] = data
            if isinstance(data, list):
                body["count"] = len(data)
        return jsonify(body), status

    @staticmethod
    def error(message: str, status: int = 400, code: str = None):
        body: dict = {"success": False, "error": message}
        if code:
            body["error_code"] = code
        return jsonify(body), status

    @staticmethod
    def paginated(data: List, page: int, per_page: int, total: int,
                  message: str = "OK"):
        pages = (total + per_page - 1) // per_page
        return jsonify({
            "success": True,
            "message": message,
            "data": data,
            "count": len(data),
            "pagination": {
                "page":     page,
                "per_page": per_page,
                "total":    total,
                "pages":    pages,
                "has_next": page < pages,
                "has_prev": page > 1,
            },
        }), 200
