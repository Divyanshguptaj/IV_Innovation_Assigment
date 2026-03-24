from pydantic import BaseModel, EmailStr, Field
from decimal import Decimal
from datetime import datetime
from typing import Optional


class VendorBase(BaseModel):
    name: str = Field(..., min_length=1, max_length=255)
    contact: str = Field(..., min_length=1, max_length=100)
    email: EmailStr
    rating: Decimal = Field(default=Decimal("3.0"), ge=1, le=5)


class VendorCreate(VendorBase):
    pass


class VendorUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=1, max_length=255)
    contact: Optional[str] = Field(None, min_length=1, max_length=100)
    email: Optional[EmailStr] = None
    rating: Optional[Decimal] = Field(None, ge=1, le=5)


class VendorResponse(VendorBase):
    id: int
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}
