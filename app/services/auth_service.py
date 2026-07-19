"""
AuthService — login / logout / session management.
Separated from UserService so registration and auth are distinct concerns.
"""
import logging
import secrets
from typing import Dict, Optional

from flask import session

from app.repositories import UserRepository
from app.security import SecurityManager
from app.validators import InputValidator

logger = logging.getLogger(__name__)


class AuthService:

    def __init__(self):
        self._users = UserRepository()

    # ------------------------------------------------------------------
    # Authentication
    # ------------------------------------------------------------------

    def authenticate(self, email: str, password: str) -> Optional[Dict]:
        """
        Verify credentials. Returns public user dict or None.
        Email is normalised to lowercase before lookup.
        """
        email = InputValidator.sanitize(email.lower().strip())
        user  = self._users.find_by_email(email)
        if not user:
            return None
        if not SecurityManager.verify_password(password, user["password"]):
            return None
        return self._public(user)

    # ------------------------------------------------------------------
    # Session
    # ------------------------------------------------------------------

    def create_session(self, user: Dict) -> str:
        """Populate Flask session and return a fresh CSRF token."""
        csrf = SecurityManager.generate_csrf_token()
        session.permanent    = True
        session["user_id"]   = user["id"]
        session["email"]     = user["email"]
        session["role"]      = user["role"]
        session["name"]      = user["name"]
        session["csrf_token"] = csrf
        return csrf

    def destroy_session(self) -> None:
        session.clear()

    # ------------------------------------------------------------------
    # Helpers
    # ------------------------------------------------------------------

    @staticmethod
    def _public(user: Dict) -> Dict:
        return {
            "id":    str(user["_id"]),
            "email": user["email"],
            "name":  user["name"],
            "role":  user["role"],
        }
