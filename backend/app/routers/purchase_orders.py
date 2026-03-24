from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List
from decimal import Decimal
import datetime
import httpx

from app.database import get_db
from app.models.product import Product
from app.models.vendor import Vendor
from app.models.purchase_order import PurchaseOrder, PurchaseOrderItem
from app.schemas.purchase_order import (
    PurchaseOrderCreate,
    PurchaseOrderUpdate,
    PurchaseOrderResponse,
    PurchaseOrderSummary,
    TAX_RATE,
)
from app.utils.auth import get_current_user
from app.config import settings

router = APIRouter()


# ── helpers ───────────────────────────────────────────────────────────────────

def _generate_reference_no(db: Session) -> str:
    year = datetime.datetime.utcnow().year
    count = db.query(PurchaseOrder).filter(
        PurchaseOrder.reference_no.like(f"PO-{year}-%")
    ).count()
    return f"PO-{year}-{count + 1:04d}"


def _calculate_totals(items: List[PurchaseOrderItem]) -> tuple[Decimal, Decimal, Decimal]:
    """Return (subtotal, tax_amount, total_amount)."""
    subtotal = sum(item.line_total for item in items)
    tax_amount = (subtotal * TAX_RATE).quantize(Decimal("0.01"))
    total_amount = subtotal + tax_amount
    return subtotal, tax_amount, total_amount


async def _notify_status_change(po_id: int, reference_no: str, new_status: str):
    """Fire-and-forget call to the Node.js notification service."""
    try:
        async with httpx.AsyncClient(timeout=3.0) as client:
            await client.post(
                f"{settings.NOTIFICATION_SERVICE_URL}/notify/po-status",
                json={"po_id": po_id, "reference_no": reference_no, "status": new_status},
            )
    except Exception:
        pass  # Notifications are non-critical; never fail the main request


# ── routes ────────────────────────────────────────────────────────────────────

@router.get("/", response_model=List[PurchaseOrderSummary])
def list_purchase_orders(
    db: Session = Depends(get_db),
    _: str = Depends(get_current_user),
):
    return (
        db.query(PurchaseOrder)
        .order_by(PurchaseOrder.created_at.desc())
        .all()
    )


@router.post("/", response_model=PurchaseOrderResponse, status_code=status.HTTP_201_CREATED)
def create_purchase_order(
    payload: PurchaseOrderCreate,
    db: Session = Depends(get_db),
    current_user: str = Depends(get_current_user),
):
    # Validate vendor exists
    vendor = db.query(Vendor).filter(Vendor.id == payload.vendor_id).first()
    if not vendor:
        raise HTTPException(status_code=404, detail="Vendor not found.")

    # Build order items with price snapshot
    order_items: List[PurchaseOrderItem] = []
    for item_data in payload.items:
        product = db.query(Product).filter(Product.id == item_data.product_id).first()
        if not product:
            raise HTTPException(
                status_code=404, detail=f"Product id={item_data.product_id} not found."
            )
        line_total = (product.unit_price * item_data.quantity).quantize(Decimal("0.01"))
        order_items.append(
            PurchaseOrderItem(
                product_id=product.id,
                quantity=item_data.quantity,
                unit_price=product.unit_price,
                line_total=line_total,
            )
        )

    # Calculate totals (with 5% tax)
    subtotal, tax_amount, total_amount = _calculate_totals(order_items)

    po = PurchaseOrder(
        reference_no=_generate_reference_no(db),
        vendor_id=payload.vendor_id,
        subtotal=subtotal,
        tax_amount=tax_amount,
        total_amount=total_amount,
        notes=payload.notes,
        created_by=current_user,
        status="draft",
        items=order_items,
    )

    db.add(po)
    db.commit()
    db.refresh(po)
    return po


@router.get("/{po_id}", response_model=PurchaseOrderResponse)
def get_purchase_order(
    po_id: int,
    db: Session = Depends(get_db),
    _: str = Depends(get_current_user),
):
    po = db.query(PurchaseOrder).filter(PurchaseOrder.id == po_id).first()
    if not po:
        raise HTTPException(status_code=404, detail="Purchase order not found.")
    return po


@router.patch("/{po_id}", response_model=PurchaseOrderResponse)
async def update_purchase_order(
    po_id: int,
    payload: PurchaseOrderUpdate,
    db: Session = Depends(get_db),
    _: str = Depends(get_current_user),
):
    po = db.query(PurchaseOrder).filter(PurchaseOrder.id == po_id).first()
    if not po:
        raise HTTPException(status_code=404, detail="Purchase order not found.")

    previous_status = po.status
    update_data = payload.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(po, field, value)

    db.commit()
    db.refresh(po)

    # Notify if status changed
    if "status" in update_data and update_data["status"] != previous_status:
        await _notify_status_change(po.id, po.reference_no, po.status)

    return po


@router.delete("/{po_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_purchase_order(
    po_id: int,
    db: Session = Depends(get_db),
    _: str = Depends(get_current_user),
):
    po = db.query(PurchaseOrder).filter(PurchaseOrder.id == po_id).first()
    if not po:
        raise HTTPException(status_code=404, detail="Purchase order not found.")
    if po.status not in ("draft", "rejected"):
        raise HTTPException(
            status_code=400,
            detail="Only draft or rejected purchase orders can be deleted.",
        )
    db.delete(po)
    db.commit()
