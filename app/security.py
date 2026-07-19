"""
Security utilities — password hashing, CSRF token generation.
Decorators (require_auth, require_csrf) live in app/middleware/auth.py.
"""
import secrets

import bcrypt


class SecurityManager:

    @staticmethod
    def hash_password(password: str) -> str:
        salt = bcrypt.gensalt()
        return bcrypt.hashpw(password.encode("utf-8"), salt).decode("utf-8")

    @staticmethod
    def verify_password(plain: str, hashed: str) -> bool:
        try:
            return bcrypt.checkpw(plain.encode("utf-8"), hashed.encode("utf-8"))
        except Exception:
            return False

    @staticmethod
    def generate_csrf_token() -> str:
        return secrets.token_urlsafe(32)
