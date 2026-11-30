# Section 3.2 – Job Posting Management List

## Scope

This update extends the existing Section 3.1 Job Posting CRUD screen. It does not change the database schema, seed data, stored procedures, M4 triggers, or M6 status-management procedure.

## Implementation

- `GET /api/job-postings/search` calls the existing M2 procedure `sp_search_job_postings` with keyword, company, specialisation/category, status, and sort parameters.
- The React page displays the procedure result in a searchable and sortable table.
- Row-level Edit loads the full record through the existing M3 `sp_get_job_posting` path and reuses the existing form.
- Row-level Delete calls the existing M3 `sp_delete_job_posting` path. The procedure remains responsible for enforcing the rule that a posting with applications cannot be deleted.
- Create and Update continue to use the existing M3 procedures through the existing API routes.

## Run

Keep the existing MySQL container running on host port 3307. Keep the backend and frontend terminals open.

Backend (from `backend/`):

```powershell
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload
```

Frontend (from `frontend/`):

```powershell
npm.cmd run dev
```

Open `http://localhost:5173`.

## Manual test checklist

1. The Posting list initially shows the current rows returned by `sp_search_job_postings`.
2. Search by a partial job title and confirm that the list narrows.
3. Filter by Company, Specialisation, and Open/Closed status, individually and in combination.
4. Sort by each supported option: Title, Posted date, Application deadline, Minimum salary, and Maximum salary.
5. Select Edit on a row. Confirm that the existing form loads that posting's values. Change a harmless field and save; confirm the list refreshes.
6. Select Delete on a posting with applications. Confirm the API displays the database's specific error and the row remains.
7. Select Delete on a posting without applications only when it is safe to remove test data; confirm the list refreshes.
8. Use New posting and create a test posting with valid data; confirm it appears in the list.

## API query parameters

- `keyword`: optional partial title text, max 255 characters.
- `company_id`: optional company ID.
- `category_id`: optional specialisation/category ID.
- `job_status`: optional `open` or `closed`.
- `sort_by`: optional `title`, `posted_date`, `application_deadline`, `min_salary`, or `max_salary`.

Empty filters are sent as SQL `NULL`, so the procedure controls filtering and ordering.
