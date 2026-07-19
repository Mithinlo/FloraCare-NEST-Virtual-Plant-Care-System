"""
Payments Blueprint  —  /api/payments
Manual UPI verification workflow, replaces Stripe.
"""
import logging

from flask import Blueprint, request

from app.middleware.auth import require_auth, require_csrf
from app.repositories.payment_verification_repo import PaymentVerificationRepository
from app.repositories.order_repo import OrderRepository
from app.utils.file_upload import handle_upload
from app.utils.response import APIResponse

logger = logging.getLogger(__name__)

bp = Blueprint("payments", __name__)

_verifications = None
_orders = None

def _repos():
    global _verifications, _orders
    if _verifications is None:
        _verifications = PaymentVerificationRepository()
        _orders = OrderRepository()
    return _verifications, _orders


@bp.route("/api/payments/upload-screenshot", methods=["POST"])
@require_auth("customer")
@require_csrf()
def upload_screenshot():
    """
    Accepts multipart/form-data containing 'order_id' and 'file'.
    Uploads the screenshot securely and queues it for Admin verification.
    """
    if "file" not in request.files:
        return APIResponse.error("No file provided", 400)
        
    order_id = request.form.get("order_id")
    if not order_id:
        return APIResponse.error("order_id is required", 400)
        
    ver_repo, ord_repo = _repos()
    
    # Verify order exists and belongs to user
    order = ord_repo.find_by_id(order_id)
    if not order or order.get("customer_id") != request.current_user["id"]:
        return APIResponse.error("Order not found or unauthorized", 404)
        
    if order.get("status") == "paid":
        return APIResponse.error("Order is already paid", 400)

    # Reusing the hardened handle_upload utility for security
    filename, err = handle_upload(request.files["file"], "uploads/screenshots")
    if err:
        return APIResponse.error(err, 400)
        
    screenshot_url = filename if filename.startswith("http") else f"/uploads/screenshots/{filename}"
    
    # Queue for verification
    ver_repo.create_verification(order_id, request.current_user["id"], screenshot_url)
    
    # Update order status to verification pending
    ord_repo.update_by_id(order_id, {"status": "verification_pending"})
    
    return APIResponse.success("Screenshot uploaded. Awaiting verification.")


# ── GET /api/payments/details ────────────────────────────────────────

@bp.route("/api/payments/details", methods=["GET"])
@require_auth("customer")
def payment_details():
    """
    Retrieves the nursery owner's UPI details and QR code for completing manual payment.
    """
    order_id = request.args.get("order")
    if not order_id:
        return APIResponse.error("order parameter is required", 400)

    ver_repo, ord_repo = _repos()
    order = ord_repo.find_by_id(order_id)
    if not order or order.get("customer_id") != request.current_user["id"]:
        return APIResponse.error("Order not found or unauthorized", 404)

    nursery_id = order.get("nursery_id")
    if not nursery_id:
        return APIResponse.error("Nursery not linked to this order", 400)

    from app.repositories.nursery_repo import NurseryRepository
    from app.repositories.user_repo import UserRepository

    nursery = NurseryRepository().find_by_id(nursery_id)
    if not nursery:
        return APIResponse.error("Nursery not found", 404)

    owner_id = nursery.get("owner_id")
    if not owner_id:
        return APIResponse.error("Nursery owner not found", 404)

    owner = UserRepository().find_by_id(owner_id)
    if not owner:
        return APIResponse.error("Owner user account not found", 404)

    return APIResponse.success("Payment details retrieved", {
        "order_id": order_id,
        "amount": float(order.get("total_price", order.get("price", 0))),
        "owner_name": owner.get("name", "Nursery Owner"),
        "upi_id": owner.get("upi_id", ""),
        "phonepe_num": owner.get("phonepe_num", ""),
        "gpay_num": owner.get("gpay_num", ""),
        "paytm_num": owner.get("paytm_num", ""),
        "qr_code_url": owner.get("qr_code_url", "")
    })


# ── GET /api/payments/history ──────────────────────────────────────────

@bp.route("/api/payments/history", methods=["GET"])
@require_auth("admin")
def payment_history():
    try:
        ver_repo, ord_repo = _repos()
        orders = ord_repo.find_many({"status": {"$in": ["paid", "completed", "verification_pending"]}}, sort=[("created_at", -1)])
        
        payments = []
        for o in orders:
            payments.append({
                "transaction_id": str(o.get("_id")),
                "amount": o.get("total_amount", 0),
                "status": o.get("status"),
                "created_at": o.get("created_at")
            })
            
        return APIResponse.success("Payment history retrieved", {"payments": payments})
    except Exception as e:
        logger.exception("payment_history failed")
        return APIResponse.error(str(e), 500)

