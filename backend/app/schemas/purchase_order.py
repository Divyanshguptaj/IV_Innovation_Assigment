from pydantic import BaseModel, Field
from decimal import Decimal
from datetime import datetime
from typing import Optional, List
from app.schemas.vendor import VendorResponse
from app.schemas.product import ProductResponse


TAX_RATE = Decimal("0.05")


class POItemCreate(BaseModel):
    product_id: int
    quantity: int = Field(..., gt=0)


class POItemResponse(BaseModel):
    id: int
    product_id: int
    quantity: int
    unit_price: Decimal
    line_total: Decimal
    product: ProductResponse

    model_config = {"from_attributes": True}


class PurchaseOrderCreate(BaseModel):
    vendor_id: int
    items: List[POItemCreate] = Field(..., min_length=1)
    notes: Optional[str] = None


class PurchaseOrderUpdate(BaseModel):
    status: Optional[str] = Field(None, pattern="^(draft|pending|approved|rejected|completed)$")
    notes: Optional[str] = None


class PurchaseOrderResponse(BaseModel):
    id: int
    reference_no: str
    vendor_id: int
    status: str
    subtotal: Decimal
    tax_amount: Decimal
    total_amount: Decimal
    notes: Optional[str]
    created_by: str
    created_at: datetime
    updated_at: datetime
    vendor: VendorResponse
    items: List[POItemResponse]

    model_config = {"from_attributes": True}


class PurchaseOrderSummary(BaseModel):
    """Lightweight schema for dashboard listing."""
    id: int
    reference_no: str
    vendor_id: int
    status: str
    total_amount: Decimal
    created_by: str
    created_at: datetime
    vendor: VendorResponse

    model_config = {"from_attributes": True}
