from fastapi import APIRouter, HTTPException
from fastapi.responses import RedirectResponse
from datetime import datetime, timedelta
from urllib.parse import urlencode
import httpx

from jose import jwt
from app.config import settings

router = APIRouter()

AUTH0_AUTHORIZE_URL = f"https://{settings.AUTH0_DOMAIN}/authorize"
AUTH0_TOKEN_URL = f"https://{settings.AUTH0_DOMAIN}/oauth/token"
AUTH0_USERINFO_URL = f"https://{settings.AUTH0_DOMAIN}/userinfo"


def create_access_token(data: dict) -> str:
    payload = data.copy()
    payload["exp"] = datetime.utcnow() + timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    return jwt.encode(payload, settings.SECRET_KEY, algorithm=settings.ALGORITHM)


@router.get("/google")
def google_login():
    """Redirect user to Auth0 login page."""
    params = {
        "client_id": settings.AUTH0_CLIENT_ID,
        "redirect_uri": settings.AUTH0_CALLBACK_URL,
        "response_type": "code",
        "scope": "openid email profile",
    }
    url = f"{AUTH0_AUTHORIZE_URL}?{urlencode(params)}"
    return RedirectResponse(url)


@router.get("/callback")
async def auth0_callback(code: str):
    """Exchange Auth0 code for user info and issue our JWT."""
    try:
        async with httpx.AsyncClient() as client:
            # Exchange code for tokens
            token_response = await client.post(
                AUTH0_TOKEN_URL,
                json={
                    "code": code,
                    "client_id": settings.AUTH0_CLIENT_ID,
                    "client_secret": settings.AUTH0_CLIENT_SECRET,
                    "redirect_uri": settings.AUTH0_CALLBACK_URL,
                    "grant_type": "authorization_code",
                },
            )
            token_response.raise_for_status()
            auth0_tokens = token_response.json()

            # Fetch user profile
            user_response = await client.get(
                AUTH0_USERINFO_URL,
                headers={"Authorization": f"Bearer {auth0_tokens['access_token']}"},
            )
            user_response.raise_for_status()
            user_info = user_response.json()

    except httpx.HTTPError as exc:
        raise HTTPException(status_code=400, detail=f"Auth0 OAuth failed: {exc}")

    # Issue our own JWT
    access_token = create_access_token(
        data={
            "sub": user_info["email"],
            "name": user_info.get("name", ""),
            "picture": user_info.get("picture", ""),
        }
    )

    # Redirect to frontend with token in fragment so it never hits server logs
    redirect_url = f"{settings.FRONTEND_URL}/index.html#token={access_token}"
    return RedirectResponse(redirect_url)


@router.get("/me")
async def get_current_user_info(token: str):
    """Validate token and return user info (used by frontend on load)."""
    try:
        payload = jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
        return {
            "email": payload.get("sub"),
            "name": payload.get("name"),
            "picture": payload.get("picture"),
        }
    except Exception:
        raise HTTPException(status_code=401, detail="Invalid or expired token")
