from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.auth.dependencies import get_auth_service
from app.auth.model import User, UserRole
from app.auth.repository import AuthRepository
from app.auth.router import router as auth_router
from app.auth.service import AuthService
from app.db.database import Base


def create_test_client():
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    Base.metadata.create_all(bind=engine)

    app = FastAPI()
    app.include_router(auth_router)

    def override_get_auth_service():
        db = TestingSessionLocal()
        try:
            yield AuthService(AuthRepository(db))
        finally:
            db.close()

    app.dependency_overrides[get_auth_service] = override_get_auth_service
    return TestClient(app), TestingSessionLocal


def test_register_roles_and_login():
    client, SessionLocal = create_test_client()

    # 1. Candidate registration
    res = client.post(
        "/auth/register",
        json={
            "name": "Alice Candidate",
            "email": "alice@example.com",
            "password": "password123",
            "role": "candidate",
        },
    )
    assert res.status_code == 200, res.text

    # 2. Recruiter registration
    res = client.post(
        "/auth/register",
        json={
            "name": "Bob Recruiter",
            "email": "bob@example.com",
            "password": "password123",
            "role": "recruiter",
        },
    )
    assert res.status_code == 200, res.text

    # 3. Missing role defaults to candidate
    res = client.post(
        "/auth/register",
        json={
            "name": "Charlie Default",
            "email": "charlie@example.com",
            "password": "password123",
        },
    )
    assert res.status_code == 200, res.text

    # 4. Invalid role rejected with HTTP 422
    res = client.post(
        "/auth/register",
        json={
            "name": "Eve Admin",
            "email": "eve@example.com",
            "password": "password123",
            "role": "admin",
        },
    )
    assert res.status_code == 422, res.text

    # 5. Duplicate email handling remains unchanged (400)
    res = client.post(
        "/auth/register",
        json={
            "name": "Alice Duplicate",
            "email": "alice@example.com",
            "password": "password123",
            "role": "recruiter",
        },
    )
    assert res.status_code == 400, res.text

    # Verify roles in DB
    with SessionLocal() as db:
        alice = db.query(User).filter(User.email == "alice@example.com").first()
        bob = db.query(User).filter(User.email == "bob@example.com").first()
        charlie = db.query(User).filter(User.email == "charlie@example.com").first()
        assert alice.role == UserRole.CANDIDATE
        assert bob.role == UserRole.RECRUITER
        assert charlie.role == UserRole.CANDIDATE

    # 6. Login returns token and /auth/me returns correct role for both account types
    for email, expected_role in [
        ("alice@example.com", "candidate"),
        ("bob@example.com", "recruiter"),
    ]:
        login_res = client.post(
            "/auth/login",
            data={"username": email, "password": "password123"},
        )
        assert login_res.status_code == 200, login_res.text
        token = login_res.json()["access_token"]
        me_res = client.get(
            "/auth/me",
            headers={"Authorization": f"Bearer {token}"},
        )
        assert me_res.status_code == 200, me_res.text
        assert me_res.json()["role"] == expected_role


if __name__ == "__main__":
    test_register_roles_and_login()
    print("All registration role tests passed!")
