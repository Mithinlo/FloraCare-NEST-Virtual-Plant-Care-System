"""
Admin Payment Service
Handles verifications of customer UPI screenshots and owner withdrawals.
"""
import logging
from datetime import datetime

from app.repositories.wallet_repo import WalletRepository, WalletTransactionRepository, WithdrawalRepository
from app.repositories.payment_verification_repo import PaymentVerificationRepository
from app.repositories.order_repo import OrderRepository
from app.utils.exceptions import AppError

logger = logging.getLogger(__name__)

class AdminPaymentService:
    def __init__(self):
        self.verifications = PaymentVerificationRepository()
        self.orders = OrderRepository()
        self.wallets = WalletRepository()
        self.txs = WalletTransactionRepository()
        self.withdrawals = WithdrawalRepository()

    def approve_customer_payment(self, verification_id: str) -> bool:
        ver = self.verifications.find_by_id(verification_id)
        if not ver or ver["status"] != "pending":
            raise AppError("Invalid or already processed verification", 400)
            
        order = self.orders.find_by_id(ver["order_id"])
            
        # Update verification
        self.verifications.update_by_id(verification_id, {"status": "approved"})
        
        if order:
            # Update order to paid
            self.orders.update_by_id(ver["order_id"], {"status": "paid"})
            
            # Credit owner wallet
            amount = float(order.get("total_price", order.get("price", 0)))
            owner_id = order.get("nursery_owner_id")
            if not owner_id:
                # Try to get it by joining nursery collection if missing
                from app.repositories.nursery_repo import NurseryRepository
                nursery = NurseryRepository().find_by_id(order.get("nursery_id"))
                if nursery:
                    owner_id = nursery["owner_id"]
                    
            if owner_id:
                self.wallets.credit_wallet(owner_id, amount)
                wallet = self.wallets.get_by_owner(owner_id)
                if wallet:
                    self.txs.log_transaction(wallet["_id"], "credit", amount, order["_id"], "completed")
                
        return True

    def reject_customer_payment(self, verification_id: str) -> bool:
        ver = self.verifications.find_by_id(verification_id)
        if not ver or ver["status"] != "pending":
            raise AppError("Invalid or already processed verification", 400)
            
        # Update verification
        self.verifications.update_by_id(verification_id, {"status": "rejected"})
        
        order = self.orders.find_by_id(ver["order_id"])
        if order:
            # Update order to payment_rejected (or cancelled)
            self.orders.update_by_id(ver["order_id"], {"status": "rejected"})
        return True

    def approve_withdrawal(self, withdrawal_id: str) -> bool:
        wd = self.withdrawals.find_by_id(withdrawal_id)
        if not wd or wd["status"] != "pending":
            raise AppError("Invalid or already processed withdrawal", 400)
            
        owner_id = wd["owner_id"]
        amount = wd["amount"]
        
        if not self.wallets.complete_withdrawal(owner_id, amount):
            logger.warning(f"Wallet missing pending funds for owner {owner_id}. Approving withdrawal anyway for data consistency.")
            
        self.withdrawals.update_by_id(withdrawal_id, {"status": "approved", "processed_at": datetime.utcnow()})
        wallet = self.wallets.get_by_owner(owner_id)
        if wallet:
            # Update transaction status
            self.txs.update_one({"reference_id": withdrawal_id}, {"status": "completed"})
        return True

    def reject_withdrawal(self, withdrawal_id: str) -> bool:
        wd = self.withdrawals.find_by_id(withdrawal_id)
        if not wd or wd["status"] != "pending":
            raise AppError("Invalid or already processed withdrawal", 400)
            
        owner_id = wd["owner_id"]
        amount = wd["amount"]
        
        if not self.wallets.fail_withdrawal(owner_id, amount):
            logger.warning(f"Wallet missing pending funds for owner {owner_id}. Rejecting withdrawal anyway for data consistency.")
            
        self.withdrawals.update_by_id(withdrawal_id, {"status": "rejected", "processed_at": datetime.utcnow()})
        wallet = self.wallets.get_by_owner(owner_id)
        if wallet:
            # Update transaction status
            self.txs.update_one({"reference_id": withdrawal_id}, {"status": "failed"})
        return True
