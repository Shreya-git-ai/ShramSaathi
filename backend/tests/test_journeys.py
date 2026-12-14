from datetime import date, timedelta

from app import auth, models
from .conftest import TestingSession, employer, worker


def register_and_login(client, account):
    response = client.post("/api/auth/register", json=account)
    assert response.status_code == 201, response.text
    response = client.post("/api/auth/login", json={"email": account["email"], "password": account["password"]})
    assert response.status_code == 200, response.text
    return response.json()["user"]


def create_admin():
    with TestingSession() as db:
        admin = models.User(full_name="Test Admin", email="admin@example.com", phone="+919876543219", hashed_password=auth.password_hash.hash("StrongPass123!"), role="admin", is_verified=True, verification_status="verified")
        db.add(admin)
        db.commit()


def test_full_multi_worker_employer_admin_journey_and_permissions(client):
    first_worker = worker()
    second_worker = worker(email="second@example.com", phone="+919876543212")
    third_worker = worker(email="third@example.com", phone="+919876543214")
    employer_account = employer()
    first_worker_user = register_and_login(client, first_worker)
    register_and_login(client, second_worker)
    register_and_login(client, third_worker)
    employer_user = register_and_login(client, employer_account)

    created = client.post("/api/jobs", json={
        "title": "Boundary wall masonry", "description": "Build a boundary wall with daily pay.",
        "skills": ["mason", "helper"], "location": "Hebbal", "wage": 850,
        "start_date": (date.today() + timedelta(days=1)).isoformat(), "duration": "Full day",
        "workers_needed": 2,
    })
    assert created.status_code == 201, created.text
    job_id = created.json()["id"]
    assert client.get("/api/jobs/999999/matches").status_code == 404

    client.post("/api/auth/login", json={"email": first_worker["email"], "password": first_worker["password"]})
    assert client.put("/api/workers/me", json={"location": "Yelahanka", "primary_skill": "Mason", "skills": ["mason", "helper"], "experience": "Five years", "availability": "", "max_travel_km": 25, "expected_wage": 900}).status_code == 200
    assert client.get("/api/workers/me").json()["expected_wage"] == 900
    assert client.get("/api/admin/stats").status_code == 403
    assert client.post(f"/api/jobs/{job_id}/applications").status_code == 201
    assert client.post(f"/api/jobs/{job_id}/applications").status_code == 409

    client.post("/api/auth/login", json={"email": employer_account["email"], "password": employer_account["password"]})
    profile = client.put("/api/employers/me", json={"business_name": "Build Co Updated", "business_location": "Bengaluru", "description": "Local construction employer"})
    assert profile.status_code == 200
    edited = client.put(f"/api/jobs/{job_id}", json={"title": "Boundary wall masonry updated", "description": "Build a boundary wall with daily pay.", "skills": ["mason", "helper"], "location": "Hebbal", "wage": 875, "start_date": (date.today() + timedelta(days=1)).isoformat(), "duration": "Full day", "workers_needed": 2})
    assert edited.status_code == 200
    application = client.get("/api/applications").json()[0]
    assert application["worker_id"] == first_worker_user["id"]
    assert application["phone"] is None
    assert client.patch(f"/api/applications/{application['id']}", json={"status": "accepted"}).status_code == 200
    assert client.get("/api/applications").json()[0]["phone"] is not None
    assert client.patch(f"/api/applications/{application['id']}", json={"status": "rejected"}).status_code == 409

    client.post("/api/auth/login", json={"email": second_worker["email"], "password": second_worker["password"]})
    visible_jobs = client.get("/api/jobs").json()
    assert next(job for job in visible_jobs if job["id"] == str(job_id))["status"] == "Hiring"
    assert client.post(f"/api/jobs/{job_id}/applications").status_code == 201
    assert client.get("/api/jobs/{}/matches".format(job_id)).status_code == 403

    client.post("/api/auth/login", json={"email": employer_account["email"], "password": employer_account["password"]})
    second_application = next(a for a in client.get("/api/applications").json() if a["worker_id"] != application["worker_id"])
    assert client.patch(f"/api/applications/{second_application['id']}", json={"status": "accepted"}).status_code == 200
    client.post("/api/auth/login", json={"email": third_worker["email"], "password": third_worker["password"]})
    full_job = next(job for job in client.get("/api/jobs").json() if job["id"] == str(job_id))
    assert full_job["status"] == "Full"
    assert client.post(f"/api/jobs/{job_id}/applications").status_code == 409
    client.post("/api/auth/login", json={"email": employer_account["email"], "password": employer_account["password"]})
    assert client.post(f"/api/jobs/{job_id}/complete").status_code == 200
    assert client.post(f"/api/jobs/{job_id}/complete").status_code == 409
    assert client.patch(f"/api/jobs/{job_id}/status", json={"status": "cancelled"}).status_code == 409

    client.post("/api/auth/login", json={"email": third_worker["email"], "password": third_worker["password"]})
    assert all(job["id"] != str(job_id) for job in client.get("/api/jobs").json())
    assert client.post("/api/ratings", json={"job_id": job_id, "to_user_id": employer_user["id"], "stars": 5}).status_code == 403
    assert client.post("/api/complaints", json={"category": "Workplace issue", "description": "Unrelated user complaint.", "job_id": job_id}).status_code == 403
    client.post("/api/auth/login", json={"email": first_worker["email"], "password": first_worker["password"]})
    worker_jobs = client.get("/api/jobs").json()
    assert next(job for job in worker_jobs if job["id"] == str(job_id))["status"] == "Completed"
    assert client.post(f"/api/jobs/{job_id}/applications").status_code == 404
    assert client.post("/api/ratings", json={"job_id": job_id, "to_user_id": employer_user["id"], "stars": 5, "comment": "Clear communication"}).status_code == 201
    assert client.post("/api/ratings", json={"job_id": job_id, "to_user_id": employer_user["id"], "stars": 4}).status_code == 409
    assert client.post("/api/complaints", json={"category": "Workplace issue", "description": "A specific workplace concern.", "job_id": job_id}).status_code == 201
    assert client.post("/api/complaints", json={"category": "Workplace issue", "description": "Invalid unrelated report.", "job_id": 999999}).status_code == 404

    client.post("/api/auth/login", json={"email": employer_account["email"], "password": employer_account["password"]})
    assert client.put(f"/api/jobs/{job_id}", json={"title": "Edit after completion", "description": "This should be rejected.", "skills": ["mason"], "location": "Hebbal", "wage": 900, "start_date": (date.today() + timedelta(days=2)).isoformat(), "duration": "Full day", "workers_needed": 2}).status_code == 409
    assert client.get("/api/complaints").json() == []

    # The employer may rate every accepted worker on the same completed job.
    for worker_id in (application["worker_id"], second_application["worker_id"]):
        assert client.post("/api/ratings", json={"job_id": job_id, "to_user_id": worker_id, "stars": 4}).status_code == 201
    assert client.post("/api/ratings", json={"job_id": job_id, "to_user_id": application["worker_id"], "stars": 3}).status_code == 409

    create_admin()
    client.post("/api/auth/login", json={"email": "admin@example.com", "password": "StrongPass123!"})
    assert client.get("/api/admin/stats").status_code == 200
    assert client.get("/api/complaints").json()[0]["status"] == "open"
    complaint_id = client.get("/api/complaints").json()[0]["id"]
    assert client.patch(f"/api/complaints/{complaint_id}/resolve").status_code == 200
    assert client.patch(f"/api/complaints/{complaint_id}/resolve").status_code == 409
    assert client.patch(f"/api/admin/users/{employer_user['id']}/verification", json={"status": "verified"}).status_code == 200


def test_hiring_request_and_rejected_request_can_apply(client):
    worker_account = worker()
    employer_account = employer()
    worker_user = register_and_login(client, worker_account)
    employer_user = register_and_login(client, employer_account)
    job = client.post("/api/jobs", json={"title": "Paint a small room", "description": "Paint one room with materials provided.", "skills": ["painter"], "location": "Hebbal", "wage": 800, "start_date": (date.today() + timedelta(days=1)).isoformat(), "duration": "Half day", "workers_needed": 1}).json()
    request_response = client.post(f"/api/jobs/{job['id']}/hiring-requests", json={"worker_id": worker_user["id"]})
    assert request_response.status_code == 201
    assert client.post(f"/api/jobs/{job['id']}/hiring-requests", json={"worker_id": worker_user["id"]}).status_code == 409
    client.post("/api/auth/login", json={"email": worker_account["email"], "password": worker_account["password"]})
    assert client.post(f"/api/jobs/{job['id']}/applications").status_code == 409
    request_id = client.get("/api/hiring-requests").json()[0]["id"]
    assert client.patch(f"/api/hiring-requests/{request_id}", json={"status": "rejected"}).status_code == 200
    assert client.patch(f"/api/hiring-requests/{request_id}", json={"status": "accepted"}).status_code == 409
    assert client.post(f"/api/jobs/{job['id']}/applications").status_code == 201

    other_employer = employer(email="other@example.com", phone="+919876543213")
    register_and_login(client, other_employer)
    assert client.put(f"/api/jobs/{job['id']}", json={"title": "Stolen edit", "description": "Must not edit another employer job.", "skills": ["painter"], "location": "Hebbal", "wage": 900, "start_date": (date.today() + timedelta(days=1)).isoformat(), "duration": "Half day", "workers_needed": 1}).status_code == 404
    assert employer_user["role"] == "employer"


def test_direct_hire_acceptance_completion_and_pair_rating(client):
    worker_account = worker()
    employer_account = employer()
    worker_user = register_and_login(client, worker_account)
    employer_user = register_and_login(client, employer_account)
    job = client.post("/api/jobs", json={"title": "Masonry repair", "description": "Repair damaged masonry on a small wall.", "skills": ["mason"], "location": "Hebbal", "wage": 900, "start_date": (date.today() + timedelta(days=1)).isoformat(), "duration": "Full day", "workers_needed": 1}).json()
    request_id = client.post(f"/api/jobs/{job['id']}/hiring-requests", json={"worker_id": worker_user["id"]}).json()["id"]
    client.post("/api/auth/login", json={"email": worker_account["email"], "password": worker_account["password"]})
    assert client.patch(f"/api/hiring-requests/{request_id}", json={"status": "accepted"}).status_code == 200
    assert client.patch(f"/api/hiring-requests/{request_id}", json={"status": "rejected"}).status_code == 409
    assert client.get("/api/jobs").json()[0]["status"] == "Worker accepted"
    client.post("/api/auth/login", json={"email": employer_account["email"], "password": employer_account["password"]})
    assert client.get("/api/hiring-requests").json()[0]["phone"] is not None
    assert client.post(f"/api/jobs/{job['id']}/complete").status_code == 200
    assert client.post("/api/ratings", json={"job_id": job["id"], "to_user_id": worker_user["id"], "stars": 5}).status_code == 201
    assert client.get("/api/ratings").json()["given"] == [{"job_id": int(job["id"]), "to_user_id": worker_user["id"]}]
    assert employer_user["id"] != worker_user["id"]
