# TalentHub — Recruitment Database (Assignment 2)

Dự án Database Systems (CO2013) — Assignment 2, thực hiện theo phân công 6 thành viên (M1–M6) trên **MySQL 8.4**.
Repo đã hoàn thiện đầy đủ **Phần 1 (Schema & Seed)**, **Phần 2 (Triggers, Stored Procedures, Functions & Tests)** và **Phần 3 (Ứng dụng Web FastAPI + React/Vite với đăng nhập phân quyền 3 vai trò cho mục 3.1, 3.2 và 3.3)**.

## Cấu trúc

- `database/schema/`: M2 — `CREATE TABLE`, `PK`/`FK`/`UNIQUE`/`CHECK` cho 20 bảng (`01_schema.sql`).
- `database/seeds/`: M3 — dữ liệu mẫu cho toàn bộ 20 bảng, mỗi bảng ≥ 5 dòng (`01_seed.sql`).
- `database/triggers/`: M2 chống danh mục tự làm cha (`m2_job_category_no_self_parent.sql`), M4 trigger nghiệp vụ SC15b (`m4_business_constraint.sql`) và thuộc tính dẫn xuất DA01 (`m4_application_count.sql`).
- `database/procedures/`: M2 tìm kiếm (`m2_search_jobs.sql`), M3 CRUD (`m3_job_crud.sql`), M5 thống kê (`m5_application_report.sql`), M6 chuyển trạng thái (`m6_change_job_status.sql`).
- `database/functions/`: M1 tỷ lệ accepted (`m1_candidate_acceptance_rate.sql`), M5 tính ngân sách (`m5_recruitment_budget.sql`).
- `database/tests/`: kịch bản SQL/Python kiểm thử độc lập cho từng thành phần M1–M6 (gồm `m3_job_crud_tests.sql`, `test_m4_business_constraint.sql`, v.v.).
- `backend/`: FastAPI, Uvicorn, `mysql-connector-python` — xác thực RBAC 3 vai trò và gọi trực tiếp stored procedure/function của MySQL.
- `frontend/`: React 19, React Router, Vite 7, Bootstrap 5, `@phosphor-icons/react`; Node >= 22.12.
- `docs/`: đề bài, báo cáo Assignment 1, hợp đồng tích hợp (`contracts.md`), từ điển dữ liệu (`data_dictionary.md`), bảng quy tắc nghiệp vụ (`business_rules.md`) và quyết định thiết kế (`decisions.md`).

## Quy ước môi trường & làm việc nhóm

- Database: MySQL 8.4, InnoDB, `utf8mb4`.
- Không commit `.env`, mật khẩu thật, `.venv`, `node_modules`, `dist/`, dữ liệu Docker.
- Volume `mysql_data` giữ dữ liệu qua các lần restart; chỉ dùng `docker compose down -v` khi chủ động reset database từ đầu.
- Frontend gọi API qua Bearer token; backend gọi stored procedure/function trong database và quản lý `COMMIT`/`ROLLBACK`.
- Nghiệp vụ SQL theo đề được thực hiện ở tầng database (`CHECK`, trigger, stored procedure, function).

## Chạy toàn bộ dự án (Phần 1, 2 & 3)

Cần **Docker Desktop**, **Python 3.12+** và **Node.js >= 22.12**. Chạy tại thư mục gốc của repo.

### Chạy nhanh bằng 1 lệnh (khuyên dùng khi demo)

```bash
./demo.sh
```

Script [demo.sh](demo.sh) tự động tạo `.env` (nếu chưa có), khởi động MySQL 8.4, nạp đủ 11 file SQL nếu database còn rỗng, cài đặt `.venv` / `node_modules` (nếu thiếu) và mở đồng thời Backend + Frontend. Nhấn `Ctrl+C` để dừng.

Khi cập nhật từ bản trước của mục 3.1 và MySQL đã có dữ liệu, nạp lại
procedure M3 trong lúc container `db` đang chạy:

```bash
docker compose exec -T db sh -c \
  'exec mysql -uroot -p"$MYSQL_ROOT_PASSWORD" "$MYSQL_DATABASE"' \
  < database/procedures/m3_job_crud.sql
```

Script trên cài lại stored procedure và giữ dữ liệu trong các bảng.

### Hoặc chạy thủ công từng bước

### 1. Chuẩn bị database & nạp toàn bộ SQL

Sao chép `.env.example` thành `.env`, thay các giá trị mật khẩu mẫu và `AUTH_SECRET` (đặt `DB_PASSWORD` trùng `MYSQL_PASSWORD` và `DB_PORT` trùng `MYSQL_PORT`):

```bash
docker compose up -d --wait db
```

Với một **database mới, rỗng**, nạp toàn bộ 11 script (schema, triggers, seed, procedures và functions cho cả mục 3.1, 3.2 và 3.3). *(Script `01_schema.sql` có `DROP TABLE`; nếu database đã nạp đủ bảng và routine thì bỏ qua bước này.)*

```bash
dbsql() {
  docker compose exec -T db sh -c \
    'exec mysql -uroot -p"$MYSQL_ROOT_PASSWORD" "$MYSQL_DATABASE"'
}

for f in \
  database/schema/01_schema.sql \
  database/triggers/m2_job_category_no_self_parent.sql \
  database/seeds/01_seed.sql \
  database/triggers/m4_application_count.sql \
  database/triggers/m4_business_constraint.sql \
  database/procedures/m2_search_jobs.sql \
  database/procedures/m3_job_crud.sql \
  database/procedures/m6_change_job_status.sql \
  database/procedures/m5_application_report.sql \
  database/functions/m1_candidate_acceptance_rate.sql \
  database/functions/m5_recruitment_budget.sql
do
  dbsql < "$f" || break
done
```

Chi tiết kịch bản kiểm thử SQL/Python từng thành phần xem tại [database/README.md](database/README.md).

### 2. Chạy Backend (FastAPI) và Frontend (React + Vite)

**Terminal 1 — Backend (từ thư mục gốc):**

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
python -m uvicorn app.main:app --reload
```

**Terminal 2 — Frontend (từ thư mục gốc):**

```bash
cd frontend
npm ci
npm run dev
```

Mở [website TalentHub](http://localhost:5173). Kiểm tra kết nối database tại [API health](http://localhost:8000/api/health/db) hoặc xem tài liệu API tại [Swagger UI](http://localhost:8000/docs).

## Phân quyền & các trang theo Phần 3

| Route | Mục | Vai trò được phép | Mô tả |
| --- | --- | --- | --- |
| `/login` | Auth | Tất cả | Đăng nhập email/mật khẩu hoặc chọn nhanh tài khoản demo từ seed (`user_account`) |
| `/jobs` | **3.2** | `candidate`, `employer`, `administrator` | Tìm kiếm, lọc, sắp xếp (`sp_search_job_postings`), xem chi tiết (`sp_get_job_posting`); sửa/xóa theo quyền sở hữu |
| `/employer/postings` (+ `/new`, `/:id/edit`) | **3.1** | Chỉ **`employer`** | CRUD tin tuyển dụng (`sp_create/get/update/delete_job_posting`) gắn chặt với công ty & campaign của chính employer |
| `/analytics` | **3.3** | Cả 3 vai trò (lọc theo quyền) | `candidate`: `fn_candidate_acceptance_rate`; `employer`: `sp_report_job_applications` + `fn_employer_recruitment_budget`; `administrator`: cả 3 tab toàn hệ thống |

## Kịch bản demo nhanh theo 3 vai trò

1. **Candidate (`an.nguyen@example.test`):**
   - Đăng nhập bằng nút Quick Demo → vào **Job Board (`/jobs`)** để tìm kiếm/lọc tin và xem chi tiết; không thấy menu **Manage Postings** (nếu cố vào `/employer/postings` sẽ bị chặn `Access Restricted`).
   - Vào **My Insights (`/analytics`)** xem tỷ lệ hồ sơ được nhận (`fn_candidate_acceptance_rate`).
2. **Employer (`minh.do@lotus.example.test` — Lotus Digital):**
   - Vào **Manage Postings (`/employer/postings`)** chỉ thấy các tin thuộc chiến dịch của mình (`701`, `706`, `707`). Tạo mới một tin (công ty tự cố định `Lotus Digital`), sửa rồi xóa tin vừa tạo.
   - Thử xóa tin `701` (đã có ứng viên) để thấy thông báo lỗi nghiệp vụ từ DB. Thử mở `/employer/postings/702/edit` (của Mekong Commerce) để thấy thông báo tài khoản không có quyền sửa tin.
   - Vào **Hiring Analytics (`/analytics`)** xem báo cáo hồ sơ công ty Lotus Digital (`sp_report_job_applications`) và ngân sách đã khai báo (`fn_employer_recruitment_budget` = `900.000.000 VND`).
3. **Administrator (`quang.admin@example.test`):**
   - Vào **Job Board (`/jobs`)** để đóng/mở tin tuyển dụng bất kỳ (`sp_change_job_status`).
   - Vào **Platform Analytics (`/analytics`)** để xem đủ cả 3 tab trên toàn bộ công ty, employer và ứng viên.
