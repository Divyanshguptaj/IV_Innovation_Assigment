from datetime import datetime, timezone
from app.database import mongo_db


async def log_ai_description(
    product_id: int,
    product_name: str,
    category: str,
    description: str,
    requested_by: str,
) -> None:
    """Store raw AI-generated description log in MongoDB."""
    collection = mongo_db["ai_description_logs"]
    await collection.insert_one(
        {
            "product_id": product_id,
            "product_name": product_name,
            "category": category,
            "description": description,
            "requested_by": requested_by,
            "generated_at": datetime.now(tz=timezone.utc),
        }
    )


async def get_description_logs(product_id: int | None = None) -> list:
    """Retrieve AI logs, optionally filtered by product."""
    collection = mongo_db["ai_description_logs"]
    query = {"product_id": product_id} if product_id else {}
    cursor = collection.find(query, {"_id": 0}).sort("generated_at", -1).limit(100)
    return await cursor.to_list(length=100)
