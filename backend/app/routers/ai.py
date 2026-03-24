from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from app.services.ai_service import generate_product_description
from app.services.mongo_service import log_ai_description
from app.utils.auth import get_current_user

router = APIRouter()


class DescriptionRequest(BaseModel):
    product_id: int
    product_name: str
    category: str


class DescriptionResponse(BaseModel):
    description: str


@router.post("/generate-description", response_model=DescriptionResponse)
async def auto_description(
    payload: DescriptionRequest,
    current_user: str = Depends(get_current_user),
):
    try:
        description = await generate_product_description(
            product_name=payload.product_name,
            category=payload.category,
        )
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"AI generation failed: {exc}")

    # Persist raw log to MongoDB (non-blocking; fire and forget pattern)
    await log_ai_description(
        product_id=payload.product_id,
        product_name=payload.product_name,
        category=payload.category,
        description=description,
        requested_by=current_user,
    )

    return DescriptionResponse(description=description)
