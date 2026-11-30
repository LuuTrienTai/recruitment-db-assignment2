import hashlib
import hmac

from fastapi import APIRouter, Depends, HTTPException

from app.auth import create_access_token, get_current_user, load_user_profile
from app.db.connection import database_cursor
from app.schemas.auth import LoginRequest

router = APIRouter(prefix="/api/auth", tags=["Authentication"])

DEMO_ACCOUNTS = [
    {
        "account_id": 101,
        "role": "candidate",
        "full_name": "An Nguyen",
        "subtitle": "Candidate · 3–5 years experience",
        "email": "an.nguyen@example.test",
        "password": "demo-user-101-password",
    },
    {
        "account_id": 102,
        "role": "candidate",
        "full_name": "Binh Tran",
        "subtitle": "Candidate · 1–3 years experience",
        "email": "binh.tran@example.test",
        "password": "demo-user-102-password",
    },
    {
        "account_id": 201,
        "role": "employer",
        "full_name": "Minh Do",
        "subtitle": "Lotus Digital · Talent Acquisition Lead",
        "email": "minh.do@lotus.example.test",
        "password": "demo-user-201-password",
    },
    {
        "account_id": 203,
        "role": "employer",
        "full_name": "Tuan Hoang",
        "subtitle": "Mekong Commerce · Recruitment Manager",
        "email": "tuan.hoang@mekong.example.test",
        "password": "demo-user-203-password",
    },
    {
        "account_id": 207,
        "role": "employer",
        "full_name": "Long Truong",
        "subtitle": "CareBridge Health · HR Manager",
        "email": "long.truong@carebridge.example.test",
        "password": "demo-user-207-password",
    },
    {
        "account_id": 301,
        "role": "administrator",
        "full_name": "Quang Nguyen",
        "subtitle": "Administrator · super_admin",
        "email": "quang.admin@example.test",
        "password": "demo-user-301-password",
    },
    {
        "account_id": 302,
        "role": "administrator",
        "full_name": "Thuy Le",
        "subtitle": "Administrator · manager",
        "email": "thuy.admin@example.test",
        "password": "demo-user-302-password",
    },
]


@router.post("/login")
def login(payload: LoginRequest):
    with database_cursor() as cursor:
        cursor.execute(
            """
            SELECT account_id, hashed_password, registration_method, account_status
            FROM user_account
            WHERE LOWER(email_address) = LOWER(%s)
            """,
            (payload.email,),
        )
        account = cursor.fetchone()
        if not account:
            raise HTTPException(401, "Invalid email or password.")
        if account["account_status"] == "locked":
            raise HTTPException(403, "This account is locked.")
        if account["account_status"] == "unverified":
            raise HTTPException(403, "This account is unverified.")
        if account["registration_method"] != "email" or not account["hashed_password"]:
            raise HTTPException(401, "This account uses social login and has no local password.")

        submitted_hash = hashlib.sha256(payload.password.encode("utf-8")).hexdigest()
        if not hmac.compare_digest(submitted_hash.lower(), account["hashed_password"].lower()):
            raise HTTPException(401, "Invalid email or password.")

        profile = load_user_profile(cursor, account["account_id"])
        if not profile:
            raise HTTPException(403, "Account does not have an assigned role.")

    token = create_access_token(profile["account_id"], profile["role"])
    return {"token": token, "user": profile}


@router.get("/me")
def current_profile(user: dict = Depends(get_current_user)):
    return user


@router.get("/demo-accounts")
def demo_accounts():
    return DEMO_ACCOUNTS
