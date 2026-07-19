"""
Models package.
Plain Python dataclasses that describe the shape of each domain object.
These are NOT ORM models — MongoDB is schema-less, so these serve as
documentation and as typed containers for data flowing through the app.
"""
from .user import UserModel
from .nursery import NurseryModel
from .plant import PlantModel
from .order import OrderModel

__all__ = ["UserModel", "NurseryModel", "PlantModel", "OrderModel"]
