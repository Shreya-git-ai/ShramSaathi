import os, uuid
from datetime import datetime, timedelta, timezone
import jwt
from fastapi import Depends, HTTPException, Request, Response
from fastapi.security import HTTPBearer
from pwdlib import PasswordHash
from sqlalchemy.orm import Session
from .database import get_db
from .models import RefreshSession, User

APP_ENV = os.environ.get("APP_ENV", "development").lower()
SECRET = os.environ.get("JWT_SECRET_KEY")
if not SECRET and APP_ENV in {"development", "dev", "local"}:
    SECRET = "shramsaathi-local-development-secret-key-change-for-shared-use"
if not SECRET or len(SECRET) < 32:
    raise RuntimeError("Set JWT_SECRET_KEY to at least 32 characters before starting outside local development")
ALGORITHM = "HS256"
ACCESS_MINUTES = int(os.environ.get("ACCESS_TOKEN_MINUTES", "15"))
REFRESH_DAYS = int(os.environ.get("REFRESH_TOKEN_DAYS", "14"))
COOKIE_SECURE = os.environ.get("COOKIE_SECURE", "false" if APP_ENV in {"development", "dev", "local"} else "true").lower() == "true"
COOKIE_SAMESITE = os.environ.get("COOKIE_SAMESITE", "lax")
password_hash = PasswordHash.recommended()
bearer = HTTPBearer(auto_error=False)

def make_access(user):
    now = datetime.now(timezone.utc)
    return jwt.encode({"sub": str(user.id), "role": user.role, "iat": now, "exp": now + timedelta(minutes=ACCESS_MINUTES), "type": "access"}, SECRET, algorithm=ALGORITHM)

def issue_refresh(user, db):
    jti = str(uuid.uuid4()); expires = datetime.now(timezone.utc) + timedelta(days=REFRESH_DAYS)
    db.add(RefreshSession(jti=jti, user_id=user.id, expires_at=expires)); db.flush()
    return jwt.encode({"sub": str(user.id), "jti": jti, "iat": datetime.now(timezone.utc), "exp": expires, "type": "refresh"}, SECRET, algorithm=ALGORITHM)

def set_cookies(response, access, refresh):
    response.set_cookie("access_token", access, httponly=True, secure=COOKIE_SECURE, samesite=COOKIE_SAMESITE, max_age=ACCESS_MINUTES*60, path="/")
    response.set_cookie("refresh_token", refresh, httponly=True, secure=COOKIE_SECURE, samesite=COOKIE_SAMESITE, max_age=REFRESH_DAYS*86400, path="/api/auth")

def current_user(request: Request, credentials=Depends(bearer), db: Session=Depends(get_db)):
    token = credentials.credentials if credentials else request.cookies.get("access_token")
    if not token: raise HTTPException(401, "Authentication required")
    try:
        claims = jwt.decode(token, SECRET, algorithms=[ALGORITHM])
        if claims.get("type") != "access": raise ValueError()
        uid = int(claims["sub"])
    except (jwt.PyJWTError, ValueError, KeyError): raise HTTPException(401, "Invalid or expired authentication")
    user = db.get(User, uid)
    if not user or not user.is_active: raise HTTPException(401, "Invalid or expired authentication")
    return user

def require_role(role):
    def check(user: User=Depends(current_user)):
        if user.role != role: raise HTTPException(403, "Insufficient permissions")
        return user
    return check

def clear_cookies(response):
    response.delete_cookie("access_token", path="/", httponly=True, secure=COOKIE_SECURE, samesite=COOKIE_SAMESITE)
    response.delete_cookie("refresh_token", path="/api/auth", httponly=True, secure=COOKIE_SECURE, samesite=COOKIE_SAMESITE)
