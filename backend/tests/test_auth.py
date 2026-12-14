from app import auth
from .conftest import worker, employer

def register(client, data): return client.post("/api/auth/register", json=data)

def login(client, data): return client.post("/api/auth/login", json={"email":data["email"],"password":data["password"]})

def test_worker_registration_and_login(client):
    response=register(client,worker()); assert response.status_code==201; assert response.json()["role"]=="worker"
    assert "hashed_password" not in response.json()
    response=login(client,worker()); assert response.status_code==200; assert response.json()["user"]["role"]=="worker"
    assert client.get("/api/auth/me").status_code==200

def test_employer_registration(client):
    response=register(client,employer()); assert response.status_code==201; assert response.json()["role"]=="employer"

def test_duplicate_email_and_phone(client):
    assert register(client,worker()).status_code==201
    assert register(client,worker(phone="+919876543212")).status_code==409
    assert register(client,worker(email="other@example.com")).status_code==409

def test_invalid_credentials_and_unauthenticated(client):
    register(client,worker())
    assert client.post("/api/auth/login",json={"email":"worker@example.com","password":"wrong"}).status_code==401
    assert client.get("/api/workers/me").status_code==401
    assert client.get("/api/auth/me",headers={"Authorization":"Bearer nonsense"}).status_code==401

def test_role_boundaries(client):
    register(client,worker()); login(client,worker())
    assert client.get("/api/employers/me").status_code==403
    assert client.post("/api/auth/logout").status_code==204
    register(client,employer()); login(client,employer())
    assert client.get("/api/workers/me").status_code==403

def test_refresh_rotation_and_logout_revocation(client):
    register(client,worker()); login(client,worker())
    old_refresh=client.cookies.get("refresh_token"); assert old_refresh
    assert client.post("/api/auth/refresh").status_code==200
    assert client.cookies.get("refresh_token") != old_refresh
    client.cookies.set("refresh_token",old_refresh)
    assert client.post("/api/auth/refresh").status_code==401
    client.cookies.clear(); login(client,worker()); fresh=client.cookies.get("refresh_token")
    assert client.post("/api/auth/logout").status_code==204; client.cookies.set("refresh_token",fresh)
    assert client.post("/api/auth/refresh").status_code==401

def test_expired_jwt(client):
    response=register(client,worker()); assert response.status_code==201
    token=auth.jwt.encode({"sub":"1","role":"worker","type":"access","exp":0},auth.SECRET,algorithm=auth.ALGORITHM)
    assert client.get("/api/auth/me",headers={"Authorization":f"Bearer {token}"}).status_code==401
