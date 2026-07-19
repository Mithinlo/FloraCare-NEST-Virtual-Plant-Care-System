"""
UserService — registration and profile management.
"""
import logging
from typing import Dict, Optional, Tuple

from app.repositories import UserRepository, ActivityRepository, NotificationRepository
from app.security import SecurityManager
from app.validators import InputValidator
from app.utils.exceptions import ValidationError, ConflictError, NotFoundError

logger = logging.getLogger(__name__)

_VALID_ROLES = {"customer", "owner", "caretaker"}


class UserService:

    def __init__(self):
        self._users  = UserRepository()
        self._acts   = ActivityRepository()
        self._notifs = NotificationRepository()

    def register(self, data: Dict, ip: str = None) -> Dict:
        """
        Validate, create, and return the new user (no password field).
        Raises ValidationError / ConflictError on failure.
        """
        # Presence check
        ok, msg = InputValidator.require_fields(data, ["email", "password", "name", "role"])
        if not ok:
            raise ValidationError(msg)

        data["email"] = data["email"].lower().strip()
        data = InputValidator.sanitize(data)

        if not InputValidator.is_valid_email(data["email"]):
            raise ValidationError("Invalid email format")

        ok, msg = InputValidator.validate_password(data["password"])
        if not ok:
            raise ValidationError(msg)

        if data["role"] not in _VALID_ROLES:
            raise ValidationError(f"Role must be one of: {', '.join(sorted(_VALID_ROLES))}")

        if self._users.find_by_email(data["email"]):
            raise ConflictError("Email already registered")

        data["password"] = SecurityManager.hash_password(data["password"])
        user_id = self._users.create_user(data)
        if not user_id:
            raise RuntimeError("Failed to create user")

        self._acts.log(user_id, "user_registered", {"role": data["role"]}, ip)
        self._notifs.create(
            user_id, "Welcome!",
            f"Welcome to FloraNest Care, {data['name']}!",
        )

        return {"id": user_id, "email": data["email"],
                "name": data["name"], "role": data["role"]}

    def get_profile(self, user_id: str) -> Optional[Dict]:
        user = self._users.find_by_id(user_id)
        if not user:
            return None
        return {
            "id":         str(user["_id"]),
            "email":      user["email"],
            "name":       user["name"],
            "role":       user["role"],
            "phone":      user.get("phone", ""),
            "upi_id":     user.get("upi_id", ""),
            "phonepe_num": user.get("phonepe_num", ""),
            "gpay_num":    user.get("gpay_num", ""),
            "paytm_num":   user.get("paytm_num", ""),
            "qr_code_url": user.get("qr_code_url", ""),
            "avatar_url":  user.get("avatar_url", ""),
            "created_at": user.get("created_at"),
            "updated_at": user.get("updated_at"),
        }

    def update_profile(self, user_id: str, data: Dict) -> None:
        """Update user profile fields (name, phone, upi_id, UPI numbers, QR code)"""
        sanitized = InputValidator.sanitize(data)
        update_data = {}
        if "name" in sanitized:
            if not sanitized["name"]:
                raise ValidationError("Name cannot be empty")
            update_data["name"] = sanitized["name"]
        if "phone" in sanitized:
            if sanitized["phone"] and not InputValidator.is_valid_phone(sanitized["phone"]):
                raise ValidationError("Invalid phone format")
            update_data["phone"] = sanitized["phone"]
        if "upi_id" in sanitized:
            update_data["upi_id"] = sanitized["upi_id"]
        if "phonepe_num" in sanitized:
            update_data["phonepe_num"] = sanitized["phonepe_num"]
        if "gpay_num" in sanitized:
            update_data["gpay_num"] = sanitized["gpay_num"]
        if "paytm_num" in sanitized:
            update_data["paytm_num"] = sanitized["paytm_num"]
        if "qr_code_url" in sanitized:
            update_data["qr_code_url"] = sanitized["qr_code_url"]
        if "avatar_url" in sanitized:
            update_data["avatar_url"] = sanitized["avatar_url"]

        if not update_data:
            return

        if not self._users.update_user(user_id, update_data):
            raise RuntimeError("Failed to update user profile")

    def update_password(self, user_id: str, old_password: str, new_password: str) -> None:
        """Verify old password, validate new password, and update it"""
        if not old_password or not new_password:
            raise ValidationError("Both old and new passwords are required")

        user = self._users.find_by_id(user_id)
        if not user:
            raise NotFoundError("User not found")

        if not SecurityManager.verify_password(old_password, user["password"]):
            raise ValidationError("Incorrect current password")

        ok, msg = InputValidator.validate_password(new_password)
        if not ok:
            raise ValidationError(msg)

        hashed = SecurityManager.hash_password(new_password)
        if not self._users.update_user(user_id, {"password": hashed}):
            raise RuntimeError("Failed to update password")
