"""
Wallet Repositories
Manages wallets, wallet_transactions, and withdrawals.
"""
from typing import Dict, List, Optional
from datetime import datetime

from app.repositories.base import BaseRepository


class WalletRepository(BaseRepository):
    def __init__(self):
        super().__init__("wallets")

    def get_by_owner(self, owner_id: str) -> Optional[Dict]:
        return self.find_one({"owner_id": owner_id})

    def get_or_create(self, owner_id: str) -> Dict:
        wallet = self.get_by_owner(owner_id)
        if wallet:
            return wallet
        
        doc = {
            "owner_id": owner_id,
            "available_balance": 0.0,
            "total_earnings": 0.0,
            "pending_withdrawals": 0.0,
            "created_at": datetime.utcnow()
        }
        w_id = self.insert_one(doc)
        return self.find_by_id(w_id)

    def credit_wallet(self, owner_id: str, amount: float) -> bool:
        """Atomic credit for verified payments."""
        self.get_or_create(owner_id)  # ensure exists
        res = self.collection.update_one(
            {"owner_id": owner_id},
            {"$inc": {"available_balance": amount, "total_earnings": amount}}
        )
        return res.modified_count > 0

    def hold_for_withdrawal(self, owner_id: str, amount: float) -> bool:
        """Atomic hold when a withdrawal is requested."""
        res = self.collection.update_one(
            {"owner_id": owner_id, "available_balance": {"$gte": amount}},
            {"$inc": {"available_balance": -amount, "pending_withdrawals": amount}}
        )
        return res.modified_count > 0

    def complete_withdrawal(self, owner_id: str, amount: float) -> bool:
        """Atomic completion of withdrawal."""
        res = self.collection.update_one(
            {"owner_id": owner_id, "pending_withdrawals": {"$gte": amount}},
            {"$inc": {"pending_withdrawals": -amount}}
        )
        return res.modified_count > 0
        
    def fail_withdrawal(self, owner_id: str, amount: float) -> bool:
        """Atomic reversion if withdrawal fails."""
        res = self.collection.update_one(
            {"owner_id": owner_id, "pending_withdrawals": {"$gte": amount}},
            {"$inc": {"pending_withdrawals": -amount, "available_balance": amount}}
        )
        return res.modified_count > 0


class WalletTransactionRepository(BaseRepository):
    def __init__(self):
        super().__init__("wallet_transactions")

    def log_transaction(self, wallet_id: str, tx_type: str, amount: float, reference_id: str, status: str = "completed") -> str:
        doc = {
            "wallet_id": wallet_id,
            "type": tx_type,  # credit, debit
            "amount": amount,
            "reference_id": reference_id,
            "status": status,
            "created_at": datetime.utcnow()
        }
        return self.insert_one(doc)


class WithdrawalRepository(BaseRepository):
    def __init__(self):
        super().__init__("withdrawals")
