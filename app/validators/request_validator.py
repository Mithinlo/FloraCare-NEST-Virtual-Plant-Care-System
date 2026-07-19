"""
RequestValidator
HTTP-layer validation: parse JSON body, pagination params, file uploads.
"""
import logging
from typing import Dict, List, Optional, Tuple

from flask import Request

logger = logging.getLogger(__name__)


class RequestValidator:

    @staticmethod
    def json(request: Request) -> Optional[Dict]:
        """Return parsed JSON body or None if missing / malformed."""
        try:
            if not request.is_json:
                return None
            data = request.get_json(silent=True)
            return data if isinstance(data, dict) else None
        except Exception as exc:
            logger.warning("Failed to parse JSON body: %s", exc)
            return None

    @staticmethod
    def has_fields(data: Dict, fields: List[str]) -> bool:
        """Quick boolean check — use InputValidator.require_fields for messages."""
        for f in fields:
            v = data.get(f)
            if v is None:
                return False
            if isinstance(v, str) and not v.strip():
                return False
        return True

    @staticmethod
    def pagination(request: Request) -> Dict[str, int]:
        """Extract and clamp page / per_page query params."""
        try:
            page     = max(1, int(request.args.get("page", 1)))
            per_page = max(1, min(100, int(request.args.get("per_page", 20))))
        except (TypeError, ValueError):
            page, per_page = 1, 20
        return {"page": page, "per_page": per_page}

    @staticmethod
    def sort_params(request: Request, allowed: List[str]) -> Dict[str, str]:
        sort_by    = request.args.get("sort_by", "created_at")
        sort_order = request.args.get("sort_order", "desc")
        if sort_by not in allowed:
            sort_by = "created_at"
        if sort_order not in ("asc", "desc"):
            sort_order = "desc"
        return {"sort_by": sort_by, "sort_order": sort_order}

    @staticmethod
    def file_upload(file) -> Tuple[bool, str]:
        """Validate an uploaded file object. Returns (ok, error_message)."""
        if not file or not file.filename:
            return False, "No file selected"
        allowed = {"png", "jpg", "jpeg", "gif", "webp"}
        if "." not in file.filename:
            return False, "File must have an extension"
        ext = file.filename.rsplit(".", 1)[1].lower()
        if ext not in allowed:
            return False, f"File type not allowed. Allowed: {', '.join(sorted(allowed))}"
        file.seek(0, 2)
        size = file.tell()
        file.seek(0)
        if size == 0:
            return False, "File is empty"
        if size > 5 * 1024 * 1024:
            return False, "File exceeds 5 MB limit"
        return True, ""
