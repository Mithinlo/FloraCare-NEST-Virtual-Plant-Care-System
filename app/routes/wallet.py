"""
Wallet Blueprint  —  /api/wallet
Owner Wallet endpoints.
"""
from flask import Blueprint, request

from app.middleware.auth import require_auth, require_csrf
from app.services.wallet_service import WalletService
from app.utils.response import APIResponse
from app.validators import RequestValidator

bp = Blueprint("wallet", __name__)
_wallet_svc = None

def _get_svc():
    global _wallet_svc
    if _wallet_svc is None:
        _wallet_svc = WalletService()
    return _wallet_svc


@bp.route("/api/wallet", methods=["GET"])
@require_auth("owner")
def get_wallet():
    try:
        wallet = _get_svc().get_wallet(request.current_user["id"])
        return APIResponse.success("Wallet retrieved", wallet)
    except Exception as e:
        return APIResponse.error(str(e), 500)


@bp.route("/api/wallet/withdraw", methods=["POST"])
@require_auth("owner")
@require_csrf()
def withdraw():
    data = RequestValidator.json(request)
    if not data or not RequestValidator.has_fields(data, ["amount", "upi_method", "upi_id"]):
        return APIResponse.error("amount, upi_method, and upi_id are required", 400)
        
    try:
        withdrawal = _get_svc().request_withdrawal(
            request.current_user["id"],
            float(data["amount"]),
            data["upi_method"],
            data["upi_id"]
        )
        return APIResponse.success("Withdrawal requested", withdrawal)
    except Exception as e:
        return APIResponse.error(str(e), 400)
