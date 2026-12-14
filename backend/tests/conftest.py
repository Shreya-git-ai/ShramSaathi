import os
os.environ.setdefault("JWT_SECRET_KEY", "test-only-secret-key-that-is-at-least-32-bytes")
os.environ.setdefault("COOKIE_SECURE", "false")

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool
from app.database import Base, get_db
from app.main import app

engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
TestingSession = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)

@pytest.fixture
def client():
    limiter_enabled = app.state.limiter.enabled
    app.state.limiter.enabled = False
    app.state.limiter._storage.reset()
    Base.metadata.create_all(engine)
    def override_db():
        db=TestingSession()
        try: yield db
        finally: db.close()
    app.dependency_overrides[get_db]=override_db
    try:
        with TestClient(app) as c: yield c
    finally:
        app.dependency_overrides.clear(); Base.metadata.drop_all(engine); app.state.limiter._storage.reset(); app.state.limiter.enabled = limiter_enabled

def worker(email="worker@example.com", phone="+919876543210"):
    return {"full_name":"Test Worker","email":email,"phone":phone,"password":"StrongPass123!","confirm_password":"StrongPass123!","role":"worker","location":"Hebbal","primary_skill":"Mason"}

def employer(email="employer@example.com", phone="+919876543211"):
    return {"full_name":"Test Employer","email":email,"phone":phone,"password":"StrongPass123!","confirm_password":"StrongPass123!","role":"employer","business_name":"Build Co","business_location":"Bengaluru"}
