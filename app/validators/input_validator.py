"""
InputValidator
Domain-level validation: field presence, format checks, sanitisation.

Security fixes applied:
  V12 — sanitize() now also strips MongoDB operator keys ($...) from dicts
         to prevent NoSQL injection via crafted JSON payloads.
  V15 — validate_password() rejects the most common weak passwords.
"""
import re
from typing import Any, Dict, List, Tuple

# ── Common weak passwords (top-20 subset) ────────────────────────────────────
_COMMON_PASSWORDS = frozenset({
    "password", "password1", "password123", "123456", "12345678",
    "qwerty", "abc123", "letmein", "welcome", "monkey",
    "dragon", "master", "sunshine", "princess", "iloveyou",
    "admin", "admin123", "root", "toor", "pass",
})


class InputValidator:

    # ── Field presence ────────────────────────────────────────────────────────

    @staticmethod
    def require_fields(data: Dict, fields: List[str]) -> Tuple[bool, str]:
        """Return (True, '') or (False, 'Field X is required')."""
        for field in fields:
            value = data.get(field)
            if value is None:
                return False, f"Field '{field}' is required"
            if isinstance(value, str) and not value.strip():
                return False, f"Field '{field}' cannot be empty"
            if isinstance(value, (list, dict)) and not value:
                return False, f"Field '{field}' cannot be empty"
        return True, ""

    # ── Format validators ─────────────────────────────────────────────────────

    @staticmethod
    def is_valid_email(email: str) -> bool:
        pattern = r"^[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}$"
        return bool(re.match(pattern, email)) and len(email) <= 254

    @staticmethod
    def is_valid_phone(phone: str) -> bool:
        digits = re.sub(r"\D", "", phone)
        return 10 <= len(digits) <= 15

    @staticmethod
    def validate_password(password: str) -> Tuple[bool, str]:
        """
        Enforce password strength.
        V15 FIX: also rejects common passwords.
        """
        if len(password) < 8:
            return False, "Password must be at least 8 characters"
        if len(password) > 128:
            return False, "Password must be at most 128 characters"
        if not any(c.isupper() for c in password):
            return False, "Password must contain at least one uppercase letter"
        if not any(c.islower() for c in password):
            return False, "Password must contain at least one lowercase letter"
        if not any(c.isdigit() for c in password):
            return False, "Password must contain at least one digit"
        # V15 FIX — reject common passwords
        if password.lower() in _COMMON_PASSWORDS:
            return False, "Password is too common. Please choose a stronger password"
        return True, ""

    # ── Sanitisation ──────────────────────────────────────────────────────────

    @staticmethod
    def sanitize(value: Any) -> Any:
        """
        Recursively sanitise user input.

        String values:
          - HTML-escape < > " to prevent XSS when values are reflected in HTML.

        Dict keys:
          - V12 FIX: Remove any key that starts with '$' to prevent NoSQL
            injection (e.g. {"$gt": ""} bypassing MongoDB queries).

        Lists are walked recursively.
        All other types pass through unchanged.
        """
        if isinstance(value, str):
            return (
                value
                .replace("<", "&lt;")
                .replace(">", "&gt;")
                .replace('"', "&quot;")
                .strip()
            )
        if isinstance(value, dict):
            # V12 FIX: strip MongoDB operator keys before recursing
            return {
                k: InputValidator.sanitize(v)
                for k, v in value.items()
                if not (isinstance(k, str) and k.startswith("$"))
            }
        if isinstance(value, list):
            return [InputValidator.sanitize(i) for i in value]
        return value

    @staticmethod
    def sanitize_search(query: str) -> str:
        """
        Strip MongoDB operator characters from a search string.
        Used before building $regex queries.
        """
        if not query:
            return ""
        # Remove characters that have special meaning in MongoDB queries
        for ch in ("$", "{", "}", "\\", ";", "|", "&", "(", ")", "[", "]"):
            query = query.replace(ch, "")
        return query.strip()[:100]

    @staticmethod
    def is_safe_string(value: str, max_length: int = 500) -> bool:
        """
        Quick check: reject strings that look like injection attempts.
        Used as an extra guard on free-text fields.
        """
        if not isinstance(value, str):
            return False
        if len(value) > max_length:
            return False
        # Reject strings containing MongoDB operator patterns
        if re.search(r'\$[a-zA-Z]', value):
            return False
        return True
