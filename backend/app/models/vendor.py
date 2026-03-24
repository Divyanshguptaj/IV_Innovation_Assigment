from sqlalchemy import Column, Integer, String, Numeric, DateTime, func
from app.database import Base


class Vendor(Base):
    __tablename__ = "vendors"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(255), nullable=False)
    contact = Column(String(100), nullable=False)
    email = Column(String(255), unique=True, nullable=False)
    rating = Column(Numeric(2, 1), nullable=False, default=3.0)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())
