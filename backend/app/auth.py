import base64
import hashlib
import hmac
import json
import os
import time
from typing import Annotated

from fastapi import Depends, Header, HTTPException

from app.db.connection import database_cursor

AUTH_SECRET = os.getenv("AUTH_SECRET", "talenthub-local-dev-secret-key")
TOKEN_TTL_SECONDS = 60 * 60 * 24


def _b64url_encode(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")


def _b64url_decode(value: str) -> bytes:
    padding = "=" * (-len(value) % 4)
    return base64.urlsafe_b64decode(value + padding)


def create_access_token(account_id: int, role: str) -> str:
    """Create an HMAC-SHA256 signed session token valid for 24 hours."""
    payload = {
        "sub": account_id,
        "role": role,
        "exp": int(time.time()) + TOKEN_TTL_SECONDS,
    }
    encoded_payload = _b64url_encode(json.dumps(payload, separators=(",", ":")).encode("utf-8"))
    signature = hmac.new(
        AUTH_SECRET.encode("utf-8"),
        encoded_payload.encode("ascii"),
        hashlib.sha256,
    ).digest()
    return f"{encoded_payload}.{_b64url_encode(signature)}"


def verify_access_token(token: str) -> dict:
    """Validate token signature and expiration, returning the decoded claims."""
    parts = token.split(".")
    if len(parts) != 2 or not parts[0] or not parts[1]:
        raise HTTPException(401, "Invalid or expired session. Please sign in again.")

    encoded_payload, encoded_sig = parts
    expected_sig = hmac.new(
        AUTH_SECRET.encode("utf-8"),
        encoded_payload.encode("ascii"),
        hashlib.sha256,
    ).digest()
    if not hmac.compare_digest(encoded_sig, _b64url_encode(expected_sig)):
        raise HTTPException(401, "Invalid or expired session. Please sign in again.")

    try:
        claims = json.loads(_b64url_decode(encoded_payload).decode("utf-8"))
    except (ValueError, UnicodeDecodeError) as exc:
        raise HTTPException(401, "Invalid or expired session. Please sign in again.") from exc

    if not isinstance(claims.get("sub"), int) or claims.get("exp", 0) <= time.time():
        raise HTTPException(401, "Invalid or expired session. Please sign in again.")

    return claims


def load_user_profile(cursor, account_id: int) -> dict | None:
    """Load user_account and resolve EERD subtype role (employer, administrator, candidate)."""
    cursor.execute(
        """
        SELECT account_id, first_name, last_name, email_address, phone_number, account_status
        FROM user_account
        WHERE account_id = %s
        """,
        (account_id,),
    )
    account = cursor.fetchone()
    if not account:
        return None

    profile = {
        "account_id": account["account_id"],
        "first_name": account["first_name"],
        "last_name": account["last_name"],
        "full_name": f"{account['first_name']} {account['last_name']}".strip(),
        "email_address": account["email_address"],
        "phone_number": account["phone_number"],
        "account_status": account["account_status"],
    }

    cursor.execute(
        """
        SELECT e.company_id, e.job_title, c.name AS company_name, c.company_type
        FROM employer AS e
        JOIN company AS c ON c.company_id = e.company_id
        WHERE e.employer_id = %s
        """,
        (account_id,),
    )
    employer_row = cursor.fetchone()
    if employer_row:
        profile.update(
            {
                "role": "employer",
                "company_id": employer_row["company_id"],
                "company_name": employer_row["company_name"],
                "company_type": employer_row["company_type"],
                "job_title": employer_row["job_title"],
            }
        )
        return profile

    cursor.execute(
        """
        SELECT administrative_access_level
        FROM administrator
        WHERE admin_id = %s
        """,
        (account_id,),
    )
    admin_row = cursor.fetchone()
    if admin_row:
        profile.update(
            {
                "role": "administrator",
                "administrative_access_level": admin_row["administrative_access_level"],
            }
        )
        return profile

    cursor.execute(
        """
        SELECT expected_salary, experience_level
        FROM candidate
        WHERE candidate_id = %s
        """,
        (account_id,),
    )
    candidate_row = cursor.fetchone()
    if candidate_row:
        profile.update(
            {
                "role": "candidate",
                "expected_salary": str(candidate_row["expected_salary"]),
                "experience_level": candidate_row["experience_level"],
            }
        )
        return profile

    return None


def get_current_user(authorization: Annotated[str | None, Header()] = None) -> dict:
    """Authenticate Bearer token and return active user profile from database."""
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(401, "Authentication required. Please sign in.")
    token = authorization.removeprefix("Bearer ").strip()
    if not token:
        raise HTTPException(401, "Authentication required. Please sign in.")

    claims = verify_access_token(token)
    with database_cursor() as cursor:
        profile = load_user_profile(cursor, claims["sub"])

    if not profile or profile["account_status"] != "active":
        raise HTTPException(401, "Session is no longer active. Please sign in again.")
    return profile


def require_roles(*allowed_roles: str):
    """Dependency enforcing that the authenticated user has one of allowed_roles."""

    def role_guard(user: dict = Depends(get_current_user)) -> dict:
        if user["role"] not in allowed_roles:
            raise HTTPException(403, f"Access restricted to: {', '.join(allowed_roles)}.")
        return user

    return role_guard
