import os
from contextlib import asynccontextmanager
from datetime import date, datetime, timezone
from math import asin, cos, radians, sin, sqrt
import jwt
from fastapi import Depends, FastAPI, HTTPException, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from slowapi import Limiter, _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded
from slowapi.util import get_remote_address
from sqlalchemy import func, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
from . import auth, models, schemas
from .database import Base, engine, get_db

origins=[x.strip() for x in os.environ.get("FRONTEND_ORIGINS", "http://localhost:5173,http://localhost:8443").split(",") if x.strip()]

@asynccontextmanager
async def lifespan(_app):
    Base.metadata.create_all(bind=engine)
    yield

app=FastAPI(title="ShramSaathi API", version="1.0.0", lifespan=lifespan)
app.add_middleware(CORSMiddleware, allow_origins=origins, allow_credentials=True, allow_methods=["GET","POST","PUT","PATCH","DELETE"], allow_headers=["Content-Type","Authorization"])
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
    session=db.scalar(select(models.RefreshSession).where(models.RefreshSession.jti==jti).with_for_update()); user=db.get(models.User,int(claims["sub"]))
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
    auth.clear_cookies(response)
    response.status_code = 204
    return response

@app.get("/api/auth/me")
def me(user: models.User=Depends(auth.current_user)): return safe_user(user)

@app.get("/api/workers/me")
def get_worker(user: models.User=Depends(auth.require_role("worker"))): return {"user":safe_user(user), **{k:getattr(user.worker_profile,k) for k in ("location","primary_skill","skills","experience","availability","max_travel_km","expected_wage","latitude","longitude")}}

@app.put("/api/workers/me")
def put_worker(data: schemas.WorkerProfileIn, user: models.User=Depends(auth.require_role("worker")), db: Session=Depends(get_db)):
    for key,value in data.model_dump().items(): setattr(user.worker_profile,key,value)
    db.commit(); return {"user":safe_user(user), **data.model_dump()}

@app.get("/api/employers/me")
def get_employer(user: models.User=Depends(auth.require_role("employer"))): return {"user":safe_user(user), **{k:getattr(user.employer_profile,k) for k in ("business_name","business_location","description","verification_status","latitude","longitude")}}

@app.put("/api/employers/me")
def put_employer(data: schemas.EmployerProfileIn, user: models.User=Depends(auth.require_role("employer")), db: Session=Depends(get_db)):
    for key,value in data.model_dump().items(): setattr(user.employer_profile,key,value)
    db.commit(); return {"user":safe_user(user), **data.model_dump()}

def haversine(lat1, lon1, lat2, lon2):
    p1, p2 = radians(lat1), radians(lat2)
    a = sin((p2-p1)/2)**2 + cos(p1)*cos(p2)*sin(radians(lon2-lon1)/2)**2
    return 6371 * 2 * asin(sqrt(a))

def accepted_worker_count(db, job_id):
    applications=db.scalar(select(func.count()).select_from(models.JobApplication).where(models.JobApplication.job_id==job_id,models.JobApplication.status=="accepted")) or 0
    requests=db.scalar(select(func.count()).select_from(models.HiringRequest).where(models.HiringRequest.job_id==job_id,models.HiringRequest.status=="accepted")) or 0
    return applications+requests

def match_worker(db, job, user):
    p=user.worker_profile
    job_skills={s.casefold() for s in job.skills}; worker_skills={s.casefold() for s in p.skills}
    overlap=job_skills & worker_skills
    related={"mason":{"tile-layer":.6,"helper":.3},"tile-layer":{"mason":.6,"helper":.3},"helper":{"loader":.5,"mason":.3},"loader":{"helper":.5},"painter":{"plasterer":.6},"plasterer":{"painter":.6},"electrician":{"welder":.3},"welder":{"electrician":.3}}
    skill=sum(1 if needed in worker_skills else max((related.get(needed,{}).get(owned,0) for owned in worker_skills),default=0) for needed in job_skills)/max(1,len(job_skills))
    distance=None
    if p.latitude is not None and p.longitude is not None and job.latitude is not None and job.longitude is not None:
        distance=haversine(p.latitude,p.longitude,job.latitude,job.longitude)
        distance_score=max(0,1-distance/max(1,p.max_travel_km))
    else: distance_score=.5
    wage=1 if job.wage>=p.expected_wage else job.wage/max(1,p.expected_wage)
    available=1 if job.start_date.isoformat() in p.availability.split(",") else .5 if not p.availability else 0
    rating_value=db.scalar(select(func.avg(models.Rating.stars)).where(models.Rating.to_user_id==user.id))
    rating_score=(float(rating_value)/5) if rating_value is not None else .5
    score=round(100*(skill*.35+distance_score*.25+wage*.15+available*.15+rating_score*.1))
    reasons=[]
    reasons.append("matches " + ", ".join(sorted(overlap)) if overlap else "has related skills" if skill else "no relevant skill overlap")
    reasons.append(f"{distance:.1f} km away" if distance is not None else "distance unavailable")
    reasons.append("offered wage meets expectation" if wage==1 else "offered wage is below expectation")
    reasons.append("available on the job date" if available else "availability not confirmed")
    return score,{"skill":round(skill*100),"distance":round(distance_score*100),"wage":round(wage*100),"availability":round(available*100),"rating":round(rating_score*100),"distance_km":round(distance,1) if distance is not None else None},"Recommended because you " + ", ".join(reasons)

def job_out(job, db, worker=None):
    employer = db.get(models.User, job.employer_id)
    profile = employer.employer_profile if employer else None
    distance = None
    if worker and worker.latitude is not None and worker.longitude is not None and job.latitude is not None and job.longitude is not None:
        distance = round(haversine(worker.latitude, worker.longitude, job.latitude, job.longitude), 1)
    application = db.scalar(select(models.JobApplication).where(models.JobApplication.job_id==job.id, models.JobApplication.worker_id==worker.user_id)) if worker else None
    request = db.scalar(select(models.HiringRequest).where(models.HiringRequest.job_id==job.id, models.HiringRequest.worker_id==worker.user_id)) if worker else None
    avg_rating=db.scalar(select(func.avg(models.Rating.stars)).where(models.Rating.to_user_id==job.employer_id))
    result={"id":str(job.id),"title":job.title,"description":job.description,"skills":job.skills,"location":job.location,"latitude":job.latitude,"longitude":job.longitude,"wage":job.wage,"date":job.start_date.isoformat(),"duration":job.duration,"workers_needed":job.workers_needed,"status":job.status,"employer_id":str(job.employer_id),"employer_name":profile.business_name if profile else employer.full_name,"employer_rating":round(float(avg_rating),1) if avg_rating is not None else None,"employer_verified":bool(profile and profile.verification_status=="verified"),"distance_km":distance,"application_status":application.status if application else None}
    if worker:
        user=db.get(models.User,worker.user_id)
        assigned=bool((application and application.status=="accepted") or (request and request.status=="accepted"))
        if job.status=="completed": result["status"]="Completed" if assigned else "Unavailable"
        elif assigned: result["status"]="Worker accepted"
        elif application and application.status=="pending": result["status"]="Applied"
        elif application and application.status=="rejected": result["status"]="Application rejected"
        elif request and request.status=="pending": result["status"]="Request pending"
        elif accepted_worker_count(db,job.id)>=job.workers_needed: result["status"]="Full"
        elif job.status=="in_progress": result["status"]="Hiring"
        score,factors,explanation=match_worker(db,job,user)
        result.update(match_score=score,match_factors=factors,match_explanation=explanation)
    return result

@app.get("/api/jobs")
def list_jobs(user: models.User=Depends(auth.current_user), db: Session=Depends(get_db)):
    if user.role not in ("worker","employer"): raise HTTPException(403,"Insufficient permissions")
    query=select(models.Job).where(models.Job.employer_id==user.id) if user.role=="employer" else select(models.Job).where(models.Job.status.in_(["open","in_progress","completed"]))
    if user.role=="worker":
        accepted_application=select(models.JobApplication.id).where(models.JobApplication.job_id==models.Job.id,models.JobApplication.worker_id==user.id,models.JobApplication.status=="accepted").exists()
        accepted_request=select(models.HiringRequest.id).where(models.HiringRequest.job_id==models.Job.id,models.HiringRequest.worker_id==user.id,models.HiringRequest.status=="accepted").exists()
        query=query.where(or_(models.Job.status!="completed",accepted_application,accepted_request))
        query=query.where(~select(models.JobDismissal.id).where(models.JobDismissal.job_id==models.Job.id,models.JobDismissal.worker_id==user.id).exists())
    worker=user.worker_profile if user.role=="worker" else None
    jobs=db.scalars(query.order_by(models.Job.created_at.desc())).all()
    return [job_out(job,db,worker) for job in jobs]

@app.post("/api/jobs", status_code=201)
def create_job(data: schemas.JobIn, user: models.User=Depends(auth.require_role("employer")), db: Session=Depends(get_db)):
    job=models.Job(employer_id=user.id,**data.model_dump()); db.add(job); db.commit(); db.refresh(job)
    return job_out(job,db)

@app.put("/api/jobs/{job_id}")
def edit_job(job_id: int, data: schemas.JobIn, user: models.User=Depends(auth.require_role("employer")), db: Session=Depends(get_db)):
    job=db.scalar(select(models.Job).where(models.Job.id==job_id).with_for_update())
    if not job or job.employer_id!=user.id: raise HTTPException(404,"Job not found")
    if job.status!="open": raise HTTPException(409,"Only open jobs can be edited")
    for key,value in data.model_dump().items(): setattr(job,key,value)
    db.commit(); db.refresh(job); return job_out(job,db)

@app.patch("/api/jobs/{job_id}/status")
def set_job_status(job_id: int, data: schemas.JobStatusIn, user: models.User=Depends(auth.require_role("employer")), db: Session=Depends(get_db)):
    job=db.scalar(select(models.Job).where(models.Job.id==job_id).with_for_update())
    if not job or job.employer_id!=user.id: raise HTTPException(404,"Job not found")
    if data.status=="cancelled":
        if job.status!="open": raise HTTPException(409,"Only open jobs can be cancelled")
        job.status="cancelled"
    elif job.status=="cancelled": job.status="open"
    else: raise HTTPException(409,"Only cancelled jobs can be reopened")
    db.commit(); return {"id":job.id,"status":job.status}

@app.post("/api/jobs/{job_id}/applications", status_code=201)
def apply_job(job_id: int, user: models.User=Depends(auth.require_role("worker")), db: Session=Depends(get_db)):
    job=db.scalar(select(models.Job).where(models.Job.id==job_id).with_for_update())
    if not job or job.status not in ("open","in_progress"): raise HTTPException(404,"Job is not accepting workers")
    existing=db.scalar(select(models.JobApplication).where(models.JobApplication.job_id==job_id,models.JobApplication.worker_id==user.id))
    if accepted_worker_count(db,job.id)>=job.workers_needed: raise HTTPException(409,"No worker positions remain")
    if existing and existing.status=="withdrawn":
        existing.status="pending"; existing.created_at=datetime.now(timezone.utc); db.commit(); return {"id":existing.id,"status":existing.status}
    if existing or db.scalar(select(models.HiringRequest).where(models.HiringRequest.job_id==job_id,models.HiringRequest.worker_id==user.id,models.HiringRequest.status.in_(["pending","accepted"]))): raise HTTPException(409,"You have already applied or received an active hiring request")
    application=models.JobApplication(job_id=job_id,worker_id=user.id); db.add(application)
    try: db.commit()
    except IntegrityError: db.rollback(); raise HTTPException(409,"You have already applied for this job")
    db.refresh(application)
    return {"id":application.id,"status":application.status}

@app.delete("/api/jobs/{job_id}/applications")
def withdraw_application(job_id: int, user: models.User=Depends(auth.require_role("worker")), db: Session=Depends(get_db)):
    a=db.scalar(select(models.JobApplication).where(models.JobApplication.job_id==job_id,models.JobApplication.worker_id==user.id).with_for_update())
    if a:
        if a.status!="pending": raise HTTPException(409,"Only pending applications can be withdrawn")
        a.status="withdrawn"; db.commit(); return {"status":a.status}
    job=db.scalar(select(models.Job).where(models.Job.id==job_id).with_for_update())
    if not job or job.status not in ("open","in_progress"): raise HTTPException(404,"Active job not found")
    dismissal=db.scalar(select(models.JobDismissal).where(models.JobDismissal.job_id==job_id,models.JobDismissal.worker_id==user.id))
    if dismissal: return {"status":"dismissed"}
    db.add(models.JobDismissal(job_id=job_id,worker_id=user.id)); db.commit(); return {"status":"dismissed"}

@app.get("/api/applications")
def list_applications(user: models.User=Depends(auth.current_user), db: Session=Depends(get_db)):
    if user.role not in ("worker","employer"): raise HTTPException(403,"Insufficient permissions")
    query=select(models.JobApplication).join(models.Job).where(models.Job.employer_id==user.id) if user.role=="employer" else select(models.JobApplication).where(models.JobApplication.worker_id==user.id)
    result=[]
    for a in db.scalars(query).all():
        job=db.get(models.Job,a.job_id); worker=db.get(models.User,a.worker_id)
        employer=db.get(models.User,job.employer_id)
        result.append({"id":a.id,"job_id":a.job_id,"job_title":job.title,"worker_id":worker.id,"worker_name":worker.full_name,"employer_id":job.employer_id,"employer_name":employer.employer_profile.business_name if employer and employer.employer_profile else "Employer","status":a.status,"phone":worker.phone if user.role=="employer" and a.status=="accepted" else None})
    return result

@app.get("/api/hiring-requests")
def list_hiring_requests(user: models.User=Depends(auth.current_user), db: Session=Depends(get_db)):
    if user.role not in ("worker","employer"): raise HTTPException(403,"Insufficient permissions")
    query=select(models.HiringRequest).where(models.HiringRequest.worker_id==user.id) if user.role=="worker" else select(models.HiringRequest).join(models.Job).where(models.Job.employer_id==user.id)
    result=[]
    for req in db.scalars(query.order_by(models.HiringRequest.created_at.desc())).all():
        job=db.get(models.Job,req.job_id); worker=db.get(models.User,req.worker_id); owner=db.get(models.User,job.employer_id)
        result.append({"id":req.id,"job_id":job.id,"job_title":job.title,"job_status":job.status,"worker_id":worker.id,"worker_name":worker.full_name,"employer_name":owner.employer_profile.business_name if owner and owner.employer_profile else owner.full_name if owner else "Employer","status":req.status,"phone":worker.phone if user.role=="employer" and req.status=="accepted" else None})
    return result

@app.post("/api/jobs/{job_id}/hiring-requests",status_code=201)
def send_hiring_request(job_id:int,data:schemas.HiringRequestIn,user:models.User=Depends(auth.require_role("employer")),db:Session=Depends(get_db)):
    job=db.scalar(select(models.Job).where(models.Job.id==job_id).with_for_update()); worker=db.get(models.User,data.worker_id)
    if not job or job.employer_id!=user.id or job.status not in ("open","in_progress"): raise HTTPException(404,"Active job not found")
    if not worker or worker.role!="worker" or not worker.worker_profile: raise HTTPException(404,"Worker not found")
    if accepted_worker_count(db,job.id)>=job.workers_needed: raise HTTPException(409,"No worker positions remain")
    if db.scalar(select(models.JobApplication).where(models.JobApplication.job_id==job_id,models.JobApplication.worker_id==worker.id)): raise HTTPException(409,"This worker already has an application for the job")
    if db.scalar(select(models.HiringRequest).where(models.HiringRequest.job_id==job_id,models.HiringRequest.worker_id==worker.id)): raise HTTPException(409,"A request already exists")
    request=models.HiringRequest(job_id=job_id,worker_id=worker.id); db.add(request)
    try: db.commit()
    except IntegrityError: db.rollback(); raise HTTPException(409,"A request already exists")
    return {"id":request.id,"status":request.status}

@app.patch("/api/hiring-requests/{request_id}")
def decide_hiring_request(request_id:int,data:schemas.HiringDecisionIn,user:models.User=Depends(auth.require_role("worker")),db:Session=Depends(get_db)):
    req=db.scalar(select(models.HiringRequest).where(models.HiringRequest.id==request_id).with_for_update()); job=db.get(models.Job,req.job_id) if req else None
    if not req or req.worker_id!=user.id or not job: raise HTTPException(404,"Hiring request not found")
    if req.status!="pending": raise HTTPException(409,"Request has already been decided")
    if data.status=="accepted":
        job=db.scalar(select(models.Job).where(models.Job.id==job.id).with_for_update())
        if job.status not in ("open", "in_progress"): raise HTTPException(409,"This job is no longer active")
        accepted=db.scalar(select(func.count()).select_from(models.HiringRequest).where(models.HiringRequest.job_id==job.id,models.HiringRequest.status=="accepted"))
        hired_apps=db.scalar(select(func.count()).select_from(models.JobApplication).where(models.JobApplication.job_id==job.id,models.JobApplication.status=="accepted"))
        if accepted+hired_apps>=job.workers_needed: raise HTTPException(409,"No worker positions remain")
        job.status="in_progress"
    req.status=data.status; db.commit(); return {"id":req.id,"status":req.status,"job_status":job.status}

@app.patch("/api/applications/{application_id}")
def update_application(application_id: int, data: schemas.ApplicationStatusIn, user: models.User=Depends(auth.require_role("employer")), db: Session=Depends(get_db)):
    a=db.scalar(select(models.JobApplication).where(models.JobApplication.id==application_id).with_for_update()); job=db.scalar(select(models.Job).where(models.Job.id==a.job_id).with_for_update()) if a else None
    if not a or not job or job.employer_id!=user.id: raise HTTPException(404,"Application not found")
    if a.status!="pending": raise HTTPException(409,"Application has already been decided")
    if data.status=="accepted":
        if job.status not in ("open", "in_progress"): raise HTTPException(409,"This job is no longer active")
        accepted=db.scalar(select(func.count()).select_from(models.JobApplication).where(models.JobApplication.job_id==job.id,models.JobApplication.status=="accepted"))
        requested=db.scalar(select(func.count()).select_from(models.HiringRequest).where(models.HiringRequest.job_id==job.id,models.HiringRequest.status=="accepted"))
        if accepted+requested>=job.workers_needed: raise HTTPException(409,"No worker positions remain")
        job.status="in_progress"
    a.status=data.status; db.commit()
    worker=db.get(models.User,a.worker_id)
    return {"id":a.id,"status":a.status,"worker_id":worker.id,"phone":worker.phone if a.status=="accepted" else None}

@app.post("/api/jobs/{job_id}/complete")
def complete_job(job_id: int, user: models.User=Depends(auth.require_role("employer")), db: Session=Depends(get_db)):
    job=db.scalar(select(models.Job).where(models.Job.id==job_id).with_for_update())
    if not job or job.employer_id!=user.id: raise HTTPException(404,"Job not found")
    if job.status!="in_progress": raise HTTPException(409,"Only active jobs can be completed")
    job.status="completed"; db.commit(); return {"id":job.id,"status":job.status}

@app.get("/api/workers")
def list_workers(user: models.User=Depends(auth.require_role("employer")), db: Session=Depends(get_db)):
    rows=db.scalars(select(models.User).where(models.User.role=="worker",models.User.is_active.is_(True))).all()
    return [{"id":str(w.id),"name":w.full_name,"skills":w.worker_profile.skills,"location":w.worker_profile.location,"latitude":w.worker_profile.latitude,"longitude":w.worker_profile.longitude,"max_travel_km":w.worker_profile.max_travel_km,"expected_wage":w.worker_profile.expected_wage,"experience":w.worker_profile.experience,"availability":w.worker_profile.availability,"rating":float(db.scalar(select(func.avg(models.Rating.stars)).where(models.Rating.to_user_id==w.id)) or 0),"verified":w.is_verified} for w in rows if w.worker_profile]

@app.get("/api/jobs/{job_id}/matches")
def matched_workers(job_id: int, user: models.User=Depends(auth.require_role("employer")), db: Session=Depends(get_db)):
    job=db.get(models.Job,job_id)
    if not job or job.employer_id!=user.id: raise HTTPException(404,"Job not found")
    already_applied=select(models.JobApplication.id).where(models.JobApplication.job_id==job.id,models.JobApplication.worker_id==models.User.id).exists()
    already_invited=select(models.HiringRequest.id).where(models.HiringRequest.job_id==job.id,models.HiringRequest.worker_id==models.User.id).exists()
    if accepted_worker_count(db,job.id)>=job.workers_needed: return []
    rows=db.scalars(select(models.User).where(models.User.role=="worker",models.User.is_active.is_(True),~already_applied,~already_invited)).all()
    ranked=[]
    for worker in rows:
        if not worker.worker_profile: continue
        score,factors,explanation=match_worker(db,job,worker)
        rating=db.scalar(select(func.avg(models.Rating.stars)).where(models.Rating.to_user_id==worker.id))
        ranked.append({"id":str(worker.id),"name":worker.full_name,"skills":worker.worker_profile.skills,"location":worker.worker_profile.location,"latitude":worker.worker_profile.latitude,"longitude":worker.worker_profile.longitude,"max_travel_km":worker.worker_profile.max_travel_km,"expected_wage":worker.worker_profile.expected_wage,"experience":worker.worker_profile.experience,"availability":worker.worker_profile.availability,"rating":float(rating) if rating is not None else 0,"verified":worker.is_verified,"match_score":score,"factors":factors,"explanation":explanation})
    return sorted(ranked,key=lambda row:row["match_score"],reverse=True)

@app.post("/api/ratings", status_code=201)
def submit_rating(data: schemas.RatingIn, user: models.User=Depends(auth.current_user), db: Session=Depends(get_db)):
    job=db.get(models.Job,data.job_id)
    if not job or job.status!="completed": raise HTTPException(409,"Ratings require completed work")
    accepted_workers=set(db.scalars(select(models.JobApplication.worker_id).where(models.JobApplication.job_id==job.id,models.JobApplication.status=="accepted")).all())
    accepted_workers.update(db.scalars(select(models.HiringRequest.worker_id).where(models.HiringRequest.job_id==job.id,models.HiringRequest.status=="accepted")).all())
    allowed=(user.id==job.employer_id and data.to_user_id in accepted_workers) or (user.role=="worker" and user.id in accepted_workers and data.to_user_id==job.employer_id)
    if not allowed: raise HTTPException(403,"You are not part of this job")
    rating=models.Rating(job_id=job.id,from_user_id=user.id,to_user_id=data.to_user_id,stars=data.stars,comment=data.comment); db.add(rating)
    try: db.commit()
    except IntegrityError: db.rollback(); raise HTTPException(409,"You have already rated this work")
    return {"id":rating.id,"stars":rating.stars}

@app.post("/api/complaints", status_code=201)
def submit_complaint(data: schemas.ComplaintIn, user: models.User=Depends(auth.current_user), db: Session=Depends(get_db)):
    if user.role not in ("worker","employer"): raise HTTPException(403,"Insufficient permissions")
    if data.job_id is not None:
        job=db.get(models.Job,data.job_id)
        if not job: raise HTTPException(404,"Job not found")
        if user.role=="employer": involved=job.employer_id==user.id
        elif user.role=="worker":
            involved=bool(db.scalar(select(models.JobApplication.id).where(models.JobApplication.job_id==job.id,models.JobApplication.worker_id==user.id)) or db.scalar(select(models.HiringRequest.id).where(models.HiringRequest.job_id==job.id,models.HiringRequest.worker_id==user.id)))
        else: involved=False
        if not involved: raise HTTPException(403,"You are not involved with this job")
    complaint=models.Complaint(user_id=user.id,**data.model_dump()); db.add(complaint); db.commit(); db.refresh(complaint)
    return {"id":complaint.id,"status":complaint.status}

@app.get("/api/complaints")
def list_complaints(user: models.User=Depends(auth.current_user), db: Session=Depends(get_db)):
    if user.role!="admin": query=select(models.Complaint).where(models.Complaint.user_id==user.id)
    else: query=select(models.Complaint)
    return [{"id":c.id,"job_id":c.job_id,"category":c.category,"description":c.description,"status":c.status,"user_id":c.user_id,"created_at":c.created_at.isoformat()} for c in db.scalars(query.order_by(models.Complaint.created_at.desc())).all()]

@app.patch("/api/complaints/{complaint_id}/resolve")
def resolve_complaint(complaint_id: int, user: models.User=Depends(auth.require_role("admin")), db: Session=Depends(get_db)):
    complaint=db.get(models.Complaint,complaint_id)
    if not complaint: raise HTTPException(404,"Complaint not found")
    if complaint.status!="open": raise HTTPException(409,"Complaint has already been resolved")
    complaint.status="resolved"; db.commit(); return {"id":complaint.id,"status":complaint.status}

@app.get("/api/admin/stats")
def admin_stats(user: models.User=Depends(auth.require_role("admin")), db: Session=Depends(get_db)):
    count=lambda model, *criteria: db.scalar(select(func.count()).select_from(model).where(*criteria)) or 0
    return {"workers":count(models.User,models.User.role=="worker"),"employers":count(models.User,models.User.role=="employer"),"jobs_posted":count(models.Job),"active_jobs":count(models.Job,models.Job.status.in_(["open","in_progress"])),"completed_jobs":count(models.Job,models.Job.status=="completed"),"pending_complaints":count(models.Complaint,models.Complaint.status=="open"),"pending_verifications":count(models.EmployerProfile,models.EmployerProfile.verification_status=="pending")+count(models.User,models.User.role=="worker",models.User.verification_status=="pending")}

@app.get("/api/admin/users")
def admin_users(user:models.User=Depends(auth.require_role("admin")),db:Session=Depends(get_db)):
    return [{"id":u.id,"full_name":u.full_name,"email":u.email,"phone":u.phone,"role":u.role,"is_active":u.is_active,"is_verified":u.is_verified,"verification_status":u.verification_status} for u in db.scalars(select(models.User).where(models.User.role!="admin").order_by(models.User.created_at.desc())).all()]

@app.patch("/api/admin/users/{user_id}/verification")
def admin_verify_user(user_id:int,data:schemas.VerificationIn,user:models.User=Depends(auth.require_role("admin")),db:Session=Depends(get_db)):
    target=db.get(models.User,user_id)
    if not target or target.role=="admin": raise HTTPException(404,"User not found")
    target.verification_status=data.status; target.is_verified=data.status=="verified"
    if target.employer_profile: target.employer_profile.verification_status=data.status
    db.commit(); return {"id":target.id,"is_verified":target.is_verified,"verification_status":target.verification_status}

@app.get("/api/ratings")
def my_ratings(user:models.User=Depends(auth.current_user),db:Session=Depends(get_db)):
    rows=db.scalars(select(models.Rating).where(models.Rating.to_user_id==user.id).order_by(models.Rating.id.desc())).all()
    average=db.scalar(select(func.avg(models.Rating.stars)).where(models.Rating.to_user_id==user.id))
    given=db.scalars(select(models.Rating).where(models.Rating.from_user_id==user.id)).all()
    return {"average":round(float(average),2) if average is not None else None,"count":len(rows),"ratings":[{"id":r.id,"job_id":r.job_id,"from_user_id":r.from_user_id,"stars":r.stars,"comment":r.comment} for r in rows],"given":[{"job_id":r.job_id,"to_user_id":r.to_user_id} for r in given]}
