from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Path, Query, Response

from app.auth import get_current_user, require_roles
from app.db.connection import call_procedure, database_cursor
from app.schemas.job_postings import ApplicationStatusUpdate, JobPostingInput, JobStatusUpdate

router = APIRouter(prefix="/api/job-postings", tags=["Job postings"])
JobId = Annotated[int, Path(ge=1, le=4294967295)]
ApplicationId = Annotated[int, Path(ge=1, le=4294967295)]

# Positional order follows m3_job_crud.sql. Status and application count are
# managed separately by the existing database routines.
FIELDS = (
    "category_id", "company_id", "campaign_id", "title", "description",
    "working_hours", "saturday_work_policy", "job_level", "required_experience",
    "min_salary", "max_salary", "employment_type", "posted_date",
    "application_deadline", "application_method", "contact_detail",
    "employee_responsibilities", "requirements",
)
PLACEHOLDERS = ", ".join(["%s"] * len(FIELDS))


def job_values(job: JobPostingInput):
    data = job.model_dump()
    data["contact_detail"] = data["contact_detail"] or None
    return tuple(data[field] for field in FIELDS)


def serialize_salaries(row: dict) -> dict:
    for field in ("min_salary", "max_salary"):
        if row.get(field) is not None:
            row[field] = str(row[field])
    return row


def get_employer_owned_job_ids(cursor, employer_id: int, company_id: int) -> set[int]:
    cursor.execute(
        """
        SELECT jp.job_posting_id
        FROM job_posting AS jp
        JOIN recruitment_campaign AS rc ON rc.campaign_id = jp.campaign_id
        WHERE jp.company_id = %s
          AND (rc.created_by_employer_id = %s OR rc.managed_by_employer_id = %s)
        """,
        (company_id, employer_id, employer_id),
    )
    return {row["job_posting_id"] for row in cursor.fetchall()}


def assert_employer_owns_campaign(cursor, employer_id: int, company_id: int, campaign_id: int):
    cursor.execute(
        """
        SELECT rc.campaign_id, rc.created_by_employer_id, rc.managed_by_employer_id,
               e.company_id AS owner_company_id
        FROM recruitment_campaign AS rc
        JOIN employer AS e ON e.employer_id = rc.created_by_employer_id
        WHERE rc.campaign_id = %s
        """,
        (campaign_id,),
    )
    campaign = cursor.fetchone()
    if not campaign:
        raise HTTPException(422, "The selected recruitment campaign does not exist.")
    if campaign["owner_company_id"] != company_id or (
        campaign["created_by_employer_id"] != employer_id
        and campaign["managed_by_employer_id"] != employer_id
    ):
        raise HTTPException(
            403,
            "You can only create or manage job postings under your own company's campaigns.",
        )


def assert_employer_owns_job(cursor, employer_id: int, company_id: int, job_id: int):
    cursor.execute(
        """
        SELECT jp.job_posting_id, jp.company_id,
               rc.created_by_employer_id, rc.managed_by_employer_id
        FROM job_posting AS jp
        JOIN recruitment_campaign AS rc ON rc.campaign_id = jp.campaign_id
        WHERE jp.job_posting_id = %s
        """,
        (job_id,),
    )
    row = cursor.fetchone()
    if not row:
        raise HTTPException(404, "The job posting does not exist.")
    if row["company_id"] != company_id or (
        row["created_by_employer_id"] != employer_id
        and row["managed_by_employer_id"] != employer_id
    ):
        raise HTTPException(
            403,
            "You can only modify or delete job postings that belong to your own company's campaigns.",
        )


def assert_job_exists(cursor, job_id: int):
    cursor.execute(
        "SELECT job_posting_id FROM job_posting WHERE job_posting_id = %s",
        (job_id,),
    )
    if not cursor.fetchone():
        raise HTTPException(404, "The job posting does not exist.")


def assert_can_review_job_applications(cursor, user: dict, job_id: int):
    if user["role"] == "employer":
        assert_employer_owns_job(cursor, user["account_id"], user["company_id"], job_id)
    else:
        assert_job_exists(cursor, job_id)


def fetch_job_applications(cursor, job_id: int, application_id: int | None = None) -> list[dict]:
    sql = """
        SELECT a.application_id, a.job_posting_id, a.candidate_id, a.cv_no,
               a.submission_time, a.contact_name, a.email, a.phone_number,
               a.work_location, a.ai_analyze_cv, a.application_status,
               cv.name AS cv_name, cv.file_format AS cv_format,
               cand.experience_level
        FROM application AS a
        JOIN cv ON cv.candidate_id = a.candidate_id AND cv.cv_no = a.cv_no
        JOIN candidate AS cand ON cand.candidate_id = a.candidate_id
        WHERE a.job_posting_id = %s
    """
    params: list[int] = [job_id]
    if application_id is not None:
        sql += " AND a.application_id = %s"
        params.append(application_id)
    sql += " ORDER BY a.submission_time DESC, a.application_id DESC"

    cursor.execute(sql, tuple(params))
    rows = cursor.fetchall()
    for row in rows:
        row["ai_analyze_cv"] = bool(row["ai_analyze_cv"])
    return rows


def read_job(cursor, job_id: int, user: dict | None = None) -> dict:
    rows = call_procedure(cursor, "CALL sp_get_job_posting(%s)", (job_id,))
    if not rows:
        raise HTTPException(404, "The job posting does not exist.")
    job = serialize_salaries(rows[0])

    cursor.execute(
        """
        SELECT c.name AS company_name, c.sector AS company_sector, c.company_type,
               jc.name AS category_name, rc.name AS campaign_name,
               rc.created_by_employer_id, rc.managed_by_employer_id
        FROM job_posting AS jp
        JOIN company AS c ON c.company_id = jp.company_id
        JOIN job_category AS jc ON jc.category_id = jp.category_id
        JOIN recruitment_campaign AS rc ON rc.campaign_id = jp.campaign_id
        WHERE jp.job_posting_id = %s
        """,
        (job_id,),
    )
    meta = cursor.fetchone()
    if meta:
        job["company_name"] = meta["company_name"]
        job["company_sector"] = meta["company_sector"]
        job["company_type"] = meta["company_type"]
        job["category_name"] = meta["category_name"]
        job["campaign_name"] = meta["campaign_name"]
        if user and user["role"] == "employer":
            job["can_manage"] = (
                job["company_id"] == user["company_id"]
                and (
                    meta["created_by_employer_id"] == user["account_id"]
                    or meta["managed_by_employer_id"] == user["account_id"]
                )
            )
        else:
            job["can_manage"] = False

    cursor.execute(
        """
        SELECT province_city, address
        FROM work_location
        WHERE job_posting_id = %s
        ORDER BY province_city, address
        """,
        (job_id,),
    )
    job["work_locations"] = cursor.fetchall()
    return job


@router.get("/form-options")
def get_form_options(user: dict = Depends(get_current_user)):
    with database_cursor() as cursor:
        cursor.execute("SELECT CURRENT_DATE() AS today")
        today = cursor.fetchone()["today"]
        cursor.execute(
            """
            SELECT category_id, name FROM job_category
            WHERE category_level = 'specialisation' ORDER BY name, category_id
            """
        )
        categories = cursor.fetchall()
        cursor.execute("SELECT company_id, name FROM company ORDER BY name, company_id")
        companies = cursor.fetchall()
        cursor.execute(
            """
            SELECT rc.campaign_id, rc.name, rc.campaign_status,
                   rc.created_by_employer_id, rc.managed_by_employer_id,
                   e.company_id
            FROM recruitment_campaign AS rc
            JOIN employer AS e ON e.employer_id = rc.created_by_employer_id
            ORDER BY rc.name, rc.campaign_id
            """
        )
        campaigns = cursor.fetchall()

    payload = {
        "today": today,
        "categories": categories,
        "companies": companies,
        "campaigns": campaigns,
    }
    if user["role"] == "employer":
        payload["my_company_id"] = user["company_id"]
        payload["my_company_name"] = user["company_name"]
        payload["my_campaigns"] = [
            row
            for row in campaigns
            if row["company_id"] == user["company_id"]
            and (
                row["created_by_employer_id"] == user["account_id"]
                or row["managed_by_employer_id"] == user["account_id"]
            )
        ]
    return payload


@router.get("/search")
def search_job_postings(
    keyword: Annotated[str | None, Query(max_length=255)] = None,
    company_id: Annotated[int | None, Query(ge=1, le=4294967295)] = None,
    category_id: Annotated[int | None, Query(ge=1, le=4294967295)] = None,
    job_status: Annotated[str | None, Query(pattern="^(open|closed)$")] = None,
    sort_by: Annotated[
        str | None,
        Query(pattern="^(title|posted_date|application_deadline|min_salary|max_salary)$"),
    ] = None,
    user: dict = Depends(get_current_user),
):
    """Return the filtered Job Posting list using the M2 stored procedure."""
    keyword = keyword.strip() if keyword and keyword.strip() else None
    with database_cursor() as cursor:
        rows = call_procedure(
            cursor,
            "CALL sp_search_job_postings(%s, %s, %s, %s, %s)",
            (keyword, company_id, category_id, job_status, sort_by),
        )
        owned_ids = (
            get_employer_owned_job_ids(cursor, user["account_id"], user["company_id"])
            if user["role"] == "employer"
            else set()
        )
        for row in rows:
            serialize_salaries(row)
            can_manage = user["role"] == "employer" and row["job_posting_id"] in owned_ids
            row["can_manage"] = can_manage
            row["can_toggle_status"] = can_manage or user["role"] == "administrator"
        return rows


@router.get("/mine")
def list_my_job_postings(user: dict = Depends(require_roles("employer"))):
    """Return job postings owned by the signed-in employer under their company."""
    with database_cursor() as cursor:
        cursor.execute(
            """
            SELECT jp.job_posting_id, jp.title, jp.company_id, c.name AS company_name,
                   jp.category_id, jc.name AS category_name,
                   jp.campaign_id, rc.name AS campaign_name,
                   jp.job_status, jp.min_salary, jp.max_salary,
                   jp.posted_date, jp.application_deadline, jp.application_count
            FROM job_posting AS jp
            JOIN company AS c ON c.company_id = jp.company_id
            JOIN job_category AS jc ON jc.category_id = jp.category_id
            JOIN recruitment_campaign AS rc ON rc.campaign_id = jp.campaign_id
            WHERE jp.company_id = %s
              AND (rc.created_by_employer_id = %s OR rc.managed_by_employer_id = %s)
            ORDER BY jp.posted_date DESC, jp.job_posting_id DESC
            """,
            (user["company_id"], user["account_id"], user["account_id"]),
        )
        rows = cursor.fetchall()
        for row in rows:
            serialize_salaries(row)
            row["can_manage"] = True
            row["can_toggle_status"] = True
        return rows


@router.get("/{job_id}")
def get_job_posting(job_id: JobId, user: dict = Depends(get_current_user)):
    with database_cursor() as cursor:
        return read_job(cursor, job_id, user)


@router.post("", status_code=201)
def create_job_posting(
    job: JobPostingInput,
    user: dict = Depends(require_roles("employer")),
):
    if job.company_id != user["company_id"]:
        raise HTTPException(403, "You can only create job postings under your own company.")
    with database_cursor(write=True) as cursor:
        assert_employer_owns_campaign(cursor, user["account_id"], user["company_id"], job.campaign_id)
        call_procedure(
            cursor, f"CALL sp_create_job_posting({PLACEHOLDERS}, @new_job_id)", job_values(job),
        )
        cursor.execute("SELECT @new_job_id AS job_id")
        return read_job(cursor, cursor.fetchone()["job_id"], user)


@router.put("/{job_id}")
def update_job_posting(
    job_id: JobId,
    job: JobPostingInput,
    user: dict = Depends(require_roles("employer")),
):
    if job.company_id != user["company_id"]:
        raise HTTPException(403, "You cannot reassign a job posting to another company.")
    with database_cursor(write=True) as cursor:
        assert_employer_owns_job(cursor, user["account_id"], user["company_id"], job_id)
        assert_employer_owns_campaign(cursor, user["account_id"], user["company_id"], job.campaign_id)
        call_procedure(
            cursor, f"CALL sp_update_job_posting(%s, {PLACEHOLDERS})", (job_id, *job_values(job)),
        )
        return read_job(cursor, job_id, user)


@router.delete("/{job_id}", status_code=204)
def delete_job_posting(
    job_id: JobId,
    user: dict = Depends(require_roles("employer")),
):
    with database_cursor(write=True) as cursor:
        assert_employer_owns_job(cursor, user["account_id"], user["company_id"], job_id)
        call_procedure(cursor, "CALL sp_delete_job_posting(%s)", (job_id,))
    return Response(status_code=204)


@router.patch("/{job_id}/status")
def change_job_status(
    job_id: JobId,
    payload: JobStatusUpdate,
    user: dict = Depends(require_roles("employer", "administrator")),
):
    with database_cursor(write=True) as cursor:
        if user["role"] == "employer":
            assert_employer_owns_job(cursor, user["account_id"], user["company_id"], job_id)
        rows = call_procedure(
            cursor, "CALL sp_change_job_status(%s, %s)", (job_id, payload.job_status),
        )
        return rows[0] if rows else {"job_posting_id": job_id, "job_status": payload.job_status}


@router.get("/{job_id}/applications")
def list_job_applications(
    job_id: JobId,
    user: dict = Depends(require_roles("employer", "administrator")),
):
    """List applications submitted to a job posting for employer/admin review."""
    with database_cursor() as cursor:
        assert_can_review_job_applications(cursor, user, job_id)
        return fetch_job_applications(cursor, job_id)


@router.patch("/{job_id}/applications/{application_id}/status")
def change_application_status(
    job_id: JobId,
    application_id: ApplicationId,
    payload: ApplicationStatusUpdate,
    user: dict = Depends(require_roles("employer", "administrator")),
):
    """Update an application's status (submitted/viewed/interviewing/accepted/rejected)."""
    with database_cursor(write=True) as cursor:
        assert_can_review_job_applications(cursor, user, job_id)
        cursor.execute(
            """
            SELECT application_id
            FROM application
            WHERE application_id = %s AND job_posting_id = %s
            """,
            (application_id, job_id),
        )
        if not cursor.fetchone():
            raise HTTPException(404, "The application does not exist for this job posting.")

        cursor.execute(
            """
            UPDATE application
            SET application_status = %s
            WHERE application_id = %s AND job_posting_id = %s
            """,
            (payload.application_status, application_id, job_id),
        )
        return fetch_job_applications(cursor, job_id, application_id)[0]
