from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.database import Base, engine
from app.routers import auth, vendors, products, purchase_orders, ai

# Create all tables on startup (use migrations/schema.sql for production)
Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="PO Management System",
    description="Purchase Order Management API with Vendor, Product, and AI integration.",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],   # Restrict to your frontend domain in production
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router, prefix="/api/auth", tags=["Auth"])
app.include_router(vendors.router, prefix="/api/vendors", tags=["Vendors"])
app.include_router(products.router, prefix="/api/products", tags=["Products"])
app.include_router(purchase_orders.router, prefix="/api/purchase-orders", tags=["Purchase Orders"])
app.include_router(ai.router, prefix="/api/ai", tags=["AI"])


@app.get("/health")
def health_check():
    return {"status": "ok"}
