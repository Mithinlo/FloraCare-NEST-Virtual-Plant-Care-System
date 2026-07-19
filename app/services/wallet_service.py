"""
Wallet Service
Handles wallet creation, credits, and withdrawals.
"""
import logging
from datetime import datetime

from app.repositories.wallet_repo import WalletRepository, WalletTransactionRepository, WithdrawalRepository
from app.utils.exceptions import AppError

logger = logging.getLogger(__name__)

class WalletService:
    def __init__(self):
        self.wallets = WalletRepository()
        self.txs = WalletTransactionRepository()
        self.withdrawals = WithdrawalRepository()

    def get_wallet(self, owner_id: str) -> dict:
        wallet = self.wallets.get_or_create(owner_id)
        # Map total_earnings to total_earned for the frontend
        wallet["total_earned"] = wallet.get("total_earnings", 0.0)
        # Fetch recent transactions
        wallet["transactions"] = self.txs.find_many({"wallet_id": wallet["_id"]}, sort=[("created_at", -1)], limit=20)
        # Fetch withdrawals
        wallet["withdrawals_history"] = self.withdrawals.find_many({"owner_id": owner_id}, sort=[("created_at", -1)], limit=20)
        return wallet

    def request_withdrawal(self, owner_id: str, amount: float, method: str, details: str) -> dict:
        allowed_methods = {"gpay", "phonepe", "paytm", "upi"}
        if method not in allowed_methods:
            raise AppError("Invalid UPI method", 400)
            
        if amount <= 0:
            raise AppError("Amount must be greater than 0", 400)
            
        wallet = self.wallets.get_or_create(owner_id)
        if wallet.get("available_balance", 0) < amount:
            raise AppError("Insufficient balance", 400)
            
        if not self.wallets.hold_for_withdrawal(owner_id, amount):
            raise AppError("Failed to hold funds", 500)
            
        doc = {
            "owner_id": owner_id,
            "amount": amount,
            "upi_method": method,
            "upi_id": details,
            "status": "pending",
            "created_at": datetime.utcnow()
        }
        w_id = self.withdrawals.insert_one(doc)
        
        # Log debit transaction
        self.txs.log_transaction(wallet["_id"], "debit", amount, w_id, "pending")
        
        return self.withdrawals.find_by_id(w_id)
