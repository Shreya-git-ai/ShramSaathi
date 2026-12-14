"""Idempotent local demo data. Run only after migrations with APP_ENV=development."""
import os
from datetime import date, timedelta

if os.getenv("APP_ENV", "production") != "development":
    raise SystemExit("Refusing to seed outside APP_ENV=development")

from sqlalchemy import select
from app import auth, models
from app.database import SessionLocal

AREAS = {
    "Hebbal": (13.0358, 77.597), "Yelahanka": (13.1005, 77.594),
    "Whitefield": (12.9698, 77.75), "Jayanagar": (12.9308, 77.5838),
    "Rajajinagar": (12.9982, 77.553), "Marathahalli": (12.9569, 77.7011),
}
PASSWORD = "DemoPass123!"

def account(db, role, name, email, phone, **profile):
    user = db.scalar(select(models.User).where(models.User.email == email))
    if not user:
        user = models.User(full_name=name, email=email, phone=phone,
                           hashed_password=auth.password_hash.hash(PASSWORD), role=role,
                           is_verified=True, verification_status="verified")
        db.add(user); db.flush()
    if role == "worker" and not user.worker_profile:
        area = profile["location"]
        user.worker_profile = models.WorkerProfile(user_id=user.id, primary_skill=profile["skills"][0], skills=profile["skills"], location=area, latitude=AREAS[area][0], longitude=AREAS[area][1], experience="Experienced local worker", availability="", max_travel_km=20, expected_wage=profile["wage"])
    if role == "employer" and not user.employer_profile:
        area = profile["location"]
        user.employer_profile = models.EmployerProfile(user_id=user.id, business_name=name, business_location=area, latitude=AREAS[area][0], longitude=AREAS[area][1], description="Local demo employer", verification_status="verified")
    return user

with SessionLocal() as db:
    admin = account(db, "admin", "ShramSaathi Admin", "admin@demo.local", "+919900000001")
    workers = [
        account(db,"worker","Ravi Kumar","ravi@demo.local","+919900000011",location="Hebbal",skills=["mason","helper"],wage=800),
        account(db,"worker","Sita Devi","sita@demo.local","+919900000012",location="Yelahanka",skills=["painter"],wage=750),
        account(db,"worker","Arjun Das","arjun@demo.local","+919900000013",location="Whitefield",skills=["carpenter","helper"],wage=950),
    ]
    employers = [
        account(db,"employer","Shree Constructions","shree@demo.local","+919900000021",location="Hebbal"),
        account(db,"employer","Meera Homes","meera@demo.local","+919900000022",location="Jayanagar"),
    ]
    db.flush()
    jobs_data = [
        ("Mason for boundary wall",["mason","helper"],"Hebbal",850),
        ("Interior painting crew",["painter"],"Yelahanka",800),
        ("Carpenter for door fitting",["carpenter"],"Whitefield",1000),
        ("General helpers for site",["helper","loader"],"Rajajinagar",700),
        ("Plumber for apartment repair",["plumber"],"Marathahalli",900),
    ]
    jobs=[]
    for i,(title,skills,area,wage) in enumerate(jobs_data):
        job=db.scalar(select(models.Job).where(models.Job.title==title))
        if not job:
            owner=employers[i%2]; coords=AREAS[area]
            job=models.Job(employer_id=owner.id,title=title,description=f"Local {title.lower()} work. Daily wage paid at end of each day.",skills=skills,location=area,latitude=coords[0],longitude=coords[1],wage=wage,start_date=date.today()+timedelta(days=i),duration="Full day",workers_needed=2 if i==0 else 1,status="open")
            db.add(job); db.flush()
        jobs.append(job)
    existing=db.scalar(select(models.JobApplication.id).where(models.JobApplication.job_id==jobs[0].id,models.JobApplication.worker_id==workers[0].id))
    if not existing: db.add(models.JobApplication(job_id=jobs[0].id,worker_id=workers[0].id,status="pending"))
    db.commit()
    print("Demo accounts (password for all: DemoPass123!)")
    print("admin@demo.local | admin")
    print("ravi@demo.local, sita@demo.local, arjun@demo.local | worker")
    print("shree@demo.local, meera@demo.local | employer")
