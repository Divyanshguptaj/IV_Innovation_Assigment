from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    # PostgreSQL
    DATABASE_URL: str

    # MongoDB
    MONGODB_URL: str
    MONGODB_DB_NAME: str = "po_management"

    # JWT
    SECRET_KEY: str
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60

    # Auth0
    AUTH0_DOMAIN: str
    AUTH0_CLIENT_ID: str
    AUTH0_CLIENT_SECRET: str
    AUTH0_CALLBACK_URL: str = "http://localhost:8000/api/auth/callback"
    AUTH0_AUDIENCE: str = ""

    # Gemini
    GEMINI_API_KEY: str

    # Notification service
    NOTIFICATION_SERVICE_URL: str = "http://localhost:3001"

    # Frontend URL
    FRONTEND_URL: str = "http://localhost:5500"

    class Config:
        env_file = ".env"


settings = Settings()
