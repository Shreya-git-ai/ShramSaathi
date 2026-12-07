import os
from datetime import datetime, timezone
import jwt
from fastapi import Depends, FastAPI, HTTPException, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from slowapi import Limiter, _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded
from slowapi.util import get_remote_address
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
from . import auth, models, schemas
from .database import Base, engine, get_db

origins=[x.strip() for x in os.environ.get("FRONTEND_ORIGINS", "http://localhost:5173,http://localhost:8443").split(",") if x.strip()]
app=FastAPI(title="ShramSaathi API", version="1.0.0")
app.add_middleware(CORSMiddleware, allow_origins=origins, allow_credentials=True, allow_methods=["GET","POST","PUT"], allow_headers=["Content-Type","Authorization"])
limiter=Limiter(key_func=get_remote_address); app.state.limiter=limiter; app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

def safe_user(user): return {"id":user.id,"full_name":user.full_name,"email":user.email,"phone":user.phone,"role":user.role,"is_verified":user.is_verified}

@app.post("/api/auth/register", status_code=201)
@limiter.limit("5/hour")
def register(request: Request, data: schemas.RegisterIn, db: Session=Depends(get_db)):
    try: data.validate_account()
    except ValueError as e: raise HTTPException(422, str(e))
    email=data.email.lower()
    if db.scalar(select(models.User).where(models.User.email==email)): raise HTTPException(409,"An account with these details already exists")
    if db.scalar(select(models.User).where(models.User.phone==data.phone)): raise HTTPException(409,"An account with these details already exists")
    user=models.User(full_name=data.full_name.strip(), email=email, phone=data.phone.strip(), hashed_password=auth.password_hash.hash(data.password), role=data.role)
    try:
        db.add(user); db.flush()
        if data.role=="worker": user.worker_profile=models.WorkerProfile(location=data.location.strip(), primary_skill=data.primary_skill.strip(), skills=[data.primary_skill.strip()])
        else: user.employer_profile=models.EmployerProfile(business_name=data.business_name.strip(), business_location=data.business_location.strip())
        db.commit(); db.refresh(user)
    except IntegrityError:
        db.rollback(); raise HTTPException(409,"An account with these details already exists")
    except Exception:
        db.rollback(); raise
    return safe_user(user)

@app.post("/api/auth/login")
@limiter.limit("10/minute")
def login(request: Request, data: schemas.LoginIn, response: Response, db: Session=Depends(get_db)):
    user=db.scalar(select(models.User).where(models.User.email==data.email.lower()))
    if not user or not user.is_active or not auth.password_hash.verify(data.password,user.hashed_password): raise HTTPException(401,"Invalid email or password")
    refresh=auth.issue_refresh(user,db); db.commit(); auth.set_cookies(response,auth.make_access(user),refresh)
    return {"user":safe_user(user)}

@app.post("/api/auth/refresh")
def refresh(request: Request, response: Response, db: Session=Depends(get_db)):
    token=request.cookies.get("refresh_token")
    try:
        claims=jwt.decode(token or "",auth.SECRET,algorithms=[auth.ALGORITHM]); jti=claims["jti"]
        if claims.get("type")!="refresh": raise ValueError()
    except (jwt.PyJWTError,KeyError,ValueError): auth.clear_cookies(response); raise HTTPException(401,"Invalid or expired refresh session")
    session=db.get(models.RefreshSession,jti); user=db.get(models.User,int(claims["sub"]))
    expires_at = session.expires_at.replace(tzinfo=timezone.utc) if session and session.expires_at.tzinfo is None else (session.expires_at if session else None)
    if not session or session.user_id!=int(claims["sub"]) or expires_at<=datetime.now(timezone.utc) or not user or not user.is_active:
        if session: db.delete(session); db.commit()
        auth.clear_cookies(response); raise HTTPException(401,"Invalid or expired refresh session")
    db.delete(session); new_refresh=auth.issue_refresh(user,db); db.commit(); auth.set_cookies(response,auth.make_access(user),new_refresh)
    return {"user":safe_user(user)}

@app.post("/api/auth/logout", status_code=204)
def logout(request: Request, response: Response, db: Session=Depends(get_db)):
    token=request.cookies.get("refresh_token")
    if token:
        try:
            claims=jwt.decode(token,auth.SECRET,algorithms=[auth.ALGORITHM]); session=db.get(models.RefreshSession,claims.get("jti"))
            if session: db.delete(session); db.commit()
        except jwt.PyJWTError: pass
    auth.clear_cookies(response); return response

@app.get("/api/auth/me")
def me(user: models.User=Depends(auth.current_user)): return safe_user(user)

@app.get("/api/workers/me")
def get_worker(user: models.User=Depends(auth.require_role("worker"))): return {"user":safe_user(user), **{k:getattr(user.worker_profile,k) for k in ("location","primary_skill","skills","experience","availability")}}

@app.put("/api/workers/me")
def put_worker(data: schemas.WorkerProfileIn, user: models.User=Depends(auth.require_role("worker")), db: Session=Depends(get_db)):
    for key,value in data.model_dump().items(): setattr(user.worker_profile,key,value)
    db.commit(); return {"user":safe_user(user), **data.model_dump()}

@app.get("/api/employers/me")
def get_employer(user: models.User=Depends(auth.require_role("employer"))): return {"user":safe_user(user), **{k:getattr(user.employer_profile,k) for k in ("business_name","business_location","description","verification_status")}}

@app.put("/api/employers/me")
def put_employer(data: schemas.EmployerProfileIn, user: models.User=Depends(auth.require_role("employer")), db: Session=Depends(get_db)):
    for key,value in data.model_dump().items(): setattr(user.employer_profile,key,value)
    db.commit(); return {"user":safe_user(user), **data.model_dump()}
