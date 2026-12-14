from typing import Literal
from datetime import date
from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator

Role = Literal["worker", "employer"]

class RegisterIn(BaseModel):
    full_name: str = Field(min_length=2, max_length=120)
    email: EmailStr
    phone: str = Field(min_length=7, max_length=20, pattern=r"^[+0-9() .-]+$")
    password: str = Field(min_length=12, max_length=128)
    confirm_password: str = Field(min_length=12, max_length=128)
    role: Role
    location: str | None = Field(default=None, max_length=160)
    primary_skill: str | None = Field(default=None, max_length=80)
    business_name: str | None = Field(default=None, max_length=160)
    business_location: str | None = Field(default=None, max_length=160)
    @field_validator("full_name", "phone", "location", "primary_skill", "business_name", "business_location", mode="before")
    @classmethod
    def trim_registration_text(cls, value):
        return value.strip() if isinstance(value, str) else value
    @field_validator("password")
    @classmethod
    def strong_password(cls, value):
        if not (any(c.islower() for c in value) and any(c.isupper() for c in value) and any(c.isdigit() for c in value) and any(not c.isalnum() for c in value)):
            raise ValueError("Password must include uppercase, lowercase, number, and symbol")
        return value
    def validate_account(self):
        if self.password != self.confirm_password: raise ValueError("Passwords do not match")
        if self.role == "worker" and not (self.location and self.primary_skill): raise ValueError("Worker location and primary skill are required")
        if self.role == "employer" and not (self.business_name and self.business_location): raise ValueError("Business name and location are required")

class LoginIn(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)

class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    full_name: str
    email: EmailStr
    phone: str
    role: Role
    is_verified: bool

class WorkerProfileIn(BaseModel):
    location: str = Field(min_length=2, max_length=160)
    primary_skill: str = Field(min_length=2, max_length=80)
    skills: list[str] = Field(min_length=1, max_length=40)
    experience: str = Field(default="", max_length=500)
    availability: str = Field(default="", max_length=120)
    max_travel_km: int = Field(default=20, ge=1, le=200)
    expected_wage: int = Field(default=700, gt=0, le=100000)
    latitude: float | None = Field(default=None, ge=-90, le=90)
    longitude: float | None = Field(default=None, ge=-180, le=180)
    @field_validator("location", "primary_skill", mode="before")
    @classmethod
    def trim_profile_text(cls, value):
        return value.strip() if isinstance(value, str) else value
    @field_validator("skills", mode="before")
    @classmethod
    def trim_profile_skills(cls, value):
        return [skill.strip() for skill in value if isinstance(skill, str) and skill.strip()] if isinstance(value, list) else value

class EmployerProfileIn(BaseModel):
    business_name: str = Field(min_length=2, max_length=160)
    business_location: str = Field(min_length=2, max_length=160)
    description: str = Field(default="", max_length=2000)
    latitude: float | None = Field(default=None, ge=-90, le=90)
    longitude: float | None = Field(default=None, ge=-180, le=180)
    @field_validator("business_name", "business_location", "description", mode="before")
    @classmethod
    def trim_employer_text(cls, value):
        return value.strip() if isinstance(value, str) else value

class JobIn(BaseModel):
    title: str = Field(min_length=3, max_length=160)
    description: str = Field(min_length=5, max_length=5000)
    skills: list[str] = Field(min_length=1, max_length=20)
    location: str = Field(min_length=2, max_length=160)
    latitude: float | None = Field(default=None, ge=-90, le=90)
    longitude: float | None = Field(default=None, ge=-180, le=180)
    wage: int = Field(gt=0, le=100000)
    start_date: date
    duration: str = Field(min_length=2, max_length=80)
    workers_needed: int = Field(default=1, ge=1, le=100)
    @field_validator("title", "description", "location", "duration", mode="before")
    @classmethod
    def trim_job_text(cls, value):
        return value.strip() if isinstance(value, str) else value

    @field_validator("skills")
    @classmethod
    def trim_skills(cls, value):
        skills = [skill.strip() for skill in value if skill.strip()]
        if len(set(skill.casefold() for skill in skills)) != len(skills):
            raise ValueError("Skills must not contain duplicates")
        if not skills:
            raise ValueError("Select at least one skill")
        return skills
    @field_validator("start_date")
    @classmethod
    def reject_past_start_date(cls, value):
        if value < date.today():
            raise ValueError("Start date cannot be in the past")
        return value

class ApplicationStatusIn(BaseModel):
    status: Literal["accepted", "rejected"]

class ComplaintIn(BaseModel):
    category: str = Field(min_length=2, max_length=80)
    description: str = Field(min_length=5, max_length=5000)
    job_id: int | None = Field(default=None, gt=0)
    @field_validator("category", "description", mode="before")
    @classmethod
    def trim_complaint_text(cls, value):
        return value.strip() if isinstance(value, str) else value

class RatingIn(BaseModel):
    job_id: int = Field(gt=0)
    to_user_id: int = Field(gt=0)
    stars: int = Field(ge=1, le=5)
    comment: str = Field(default="", max_length=1000)

class HiringRequestIn(BaseModel):
    worker_id: int = Field(gt=0)

class HiringDecisionIn(BaseModel):
    status: Literal["accepted", "rejected"]

class JobStatusIn(BaseModel):
    status: Literal["cancelled", "open"]

class VerificationIn(BaseModel):
    status: Literal["verified", "rejected"]
