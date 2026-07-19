"""Wallet domain models."""
from dataclasses import dataclass, field
from datetime import datetime
from typing import Optional


@dataclass
class WalletModel:
    user_id: str
    balance: float = 0.0
    id: Optional[str] = None
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None

    def to_public_dict(self) -> dict:
        return {
            "id": self.id,
            "user_id": self.user_id,
            "balance": self.balance,
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
        }


@dataclass
class WalletTransactionModel:
    wallet_id: str
    user_id: str
    amount: float
    type: str  # "credit" | "debit" | "withdrawal_request"
    status: str # "completed" | "pending" | "rejected"
    description: str
    id: Optional[str] = None
    created_at: Optional[datetime] = None

    def to_public_dict(self) -> dict:
        return {
            "id": self.id,
            "wallet_id": self.wallet_id,
            "user_id": self.user_id,
            "amount": self.amount,
            "type": self.type,
            "status": self.status,
            "description": self.description,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }
