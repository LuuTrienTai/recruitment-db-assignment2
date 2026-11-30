from datetime import date
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query

from app.auth import get_current_user, require_roles
from app.db.connection import call_procedure, database_cursor

router = APIRouter(prefix="/api/analytics", tags=["Analytics"])


@router.get("/options")
def analytics_options(user: dict = Depends(get_current_user)):
    with database_cursor() as cursor:
        if user["role"] == "administrator":
            cursor.execute("SELECT company_id, name FROM company ORDER BY name, company_id")
            companies = cursor.fetchall()
            cursor.execute(
                """
                SELECT e.employer_id,
                       CONCAT(ua.first_name, ' ', ua.last_name) AS full_name,
                       e.job_title,
                       e.company_id,
                       c.name AS company_name
                FROM employer AS e
                JOIN user_account AS ua ON ua.account_id = e.employer_id
                JOIN company AS c ON c.company_id = e.company_id
                ORDER BY c.name, ua.first_name, ua.last_name
                """
            )
            employers = cursor.fetchall()
            cursor.execute(
                """
                SELECT c.candidate_id,
                       CONCAT(ua.first_name, ' ', ua.last_name) AS full_name,
                       ua.email_address,
                       c.experience_level
                FROM candidate AS c
                JOIN user_account AS ua ON ua.account_id = c.candidate_id
                ORDER BY ua.first_name, ua.last_name
                """
            )
            candidates = cursor.fetchall()
            return {"companies": companies, "employers": employers, "candidates": candidates}

        if user["role"] == "employer":
            return {
                "companies": [{"company_id": user["company_id"], "name": user["company_name"]}],
                "employers": [
                    {
                        "employer_id": user["account_id"],
                        "full_name": user["full_name"],
                        "job_title": user["job_title"],
                        "company_id": user["company_id"],
                        "company_name": user["company_name"],
                    }
                ],
                "candidates": [],
            }

        return {
            "companies": [],
            "employers": [],
            "candidates": [
                {
                    "candidate_id": user["account_id"],
                    "full_name": user["full_name"],
                    "email_address": user["email_address"],
                    "experience_level": user["experience_level"],
                }
            ],
        }


@router.get("/application-report")
def application_report(
    from_date: date | None = None,
    to_date: date | None = None,
    company_id: Annotated[int | None, Query(ge=1, le=4294967295)] = None,
    min_applications: Annotated[int, Query(ge=0)] = 0,
    user: dict = Depends(require_roles("employer", "administrator")),
):
    """Aggregate application breakdown using sp_report_job_applications (Section 2.3 / 3.3)."""
    scoped_company_id = user["company_id"] if user["role"] == "employer" else company_id

    with database_cursor() as cursor:
        rows = call_procedure(
            cursor,
            "CALL sp_report_job_applications(%s, %s, %s, %s)",
            (from_date, to_date, scoped_company_id, min_applications),
        )

    summary = {
        "total_postings": len(rows),
        "total_applications": sum(int(row["total_applications"]) for row in rows),
        "submitted": sum(int(row["submitted_count"]) for row in rows),
        "viewed": sum(int(row["viewed_count"]) for row in rows),
        "interviewing": sum(int(row["interviewing_count"]) for row in rows),
        "accepted": sum(int(row["accepted_count"]) for row in rows),
        "rejected": sum(int(row["rejected_count"]) for row in rows),
    }
    return {"rows": rows, "summary": summary, "scoped_company_id": scoped_company_id}


@router.get("/employer-budget")
def employer_budget(
    employer_id: Annotated[int | None, Query(ge=1, le=4294967295)] = None,
    from_date: date | None = None,
    to_date: date | None = None,
    user: dict = Depends(require_roles("employer", "administrator")),
):
    """Calculate total declared recruitment budget using fn_employer_recruitment_budget (Section 2.4 / 3.3)."""
    with database_cursor() as cursor:
        if user["role"] == "employer":
            target_employer_id = user["account_id"]
        else:
            if employer_id is None:
                cursor.execute("SELECT employer_id FROM employer ORDER BY employer_id LIMIT 1")
                first = cursor.fetchone()
                if not first:
                    raise HTTPException(404, "No employer records found.")
                target_employer_id = first["employer_id"]
            else:
                target_employer_id = employer_id

        cursor.execute(
            "SELECT fn_employer_recruitment_budget(%s, %s, %s) AS total_budget",
            (target_employer_id, from_date, to_date),
        )
        result = cursor.fetchone()
        total_budget = (
            str(result["total_budget"])
            if result and result["total_budget"] is not None
            else None
        )

        cursor.execute(
            """
            SELECT rn.need_id, rn.declared_date, rn.professional_position,
                   rn.job_level, rn.number_employee_required,
                   rn.expected_completion_date, rn.budget, rn.budget_source,
                   c.name AS company_name
            FROM recruitment_need AS rn
            JOIN declares_recruitment_need AS d ON d.need_id = rn.need_id
            JOIN company AS c ON c.company_id = d.company_id
            WHERE d.employer_id = %s
              AND (%s IS NULL OR rn.declared_date >= %s)
              AND (%s IS NULL OR rn.declared_date <= %s)
            ORDER BY rn.declared_date DESC, rn.need_id DESC
            """,
            (target_employer_id, from_date, from_date, to_date, to_date),
        )
        needs = cursor.fetchall()
        for need in needs:
            if need["budget"] is not None:
                need["budget"] = str(need["budget"])

    return {
        "employer_id": target_employer_id,
        "total_budget": total_budget,
        "needs": needs,
    }


@router.get("/candidate-acceptance")
def candidate_acceptance(
    candidate_id: Annotated[int | None, Query(ge=1, le=4294967295)] = None,
    from_date: date | None = None,
    to_date: date | None = None,
    user: dict = Depends(require_roles("candidate", "administrator")),
):
    """Calculate candidate acceptance rate using fn_candidate_acceptance_rate (Section 2.4 / 3.3)."""
    with database_cursor() as cursor:
        if user["role"] == "candidate":
            target_candidate_id = user["account_id"]
        else:
            if candidate_id is None:
                cursor.execute("SELECT candidate_id FROM candidate ORDER BY candidate_id LIMIT 1")
                first = cursor.fetchone()
                if not first:
                    raise HTTPException(404, "No candidate records found.")
                target_candidate_id = first["candidate_id"]
            else:
                target_candidate_id = candidate_id

        cursor.execute(
            "SELECT fn_candidate_acceptance_rate(%s, %s, %s) AS acceptance_rate",
            (target_candidate_id, from_date, to_date),
        )
        result = cursor.fetchone()
        acceptance_rate = (
            str(result["acceptance_rate"])
            if result and result["acceptance_rate"] is not None
            else None
        )

        cursor.execute(
            """
            SELECT a.application_id, a.submission_time, a.application_status,
                   a.work_location, jp.job_posting_id, jp.title AS job_title,
                   c.name AS company_name
            FROM application AS a
            JOIN job_posting AS jp ON jp.job_posting_id = a.job_posting_id
            JOIN company AS c ON c.company_id = jp.company_id
            WHERE a.candidate_id = %s
              AND (%s IS NULL OR a.submission_time >= TIMESTAMP(%s))
              AND (%s IS NULL OR DATE(a.submission_time) <= %s)
            ORDER BY a.submission_time DESC, a.application_id DESC
            """,
            (target_candidate_id, from_date, from_date, to_date, to_date),
        )
        applications = cursor.fetchall()

    return {
        "candidate_id": target_candidate_id,
        "acceptance_rate": acceptance_rate,
        "applications": applications,
    }
