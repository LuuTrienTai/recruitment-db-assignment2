# Backend — TalentHub API

Python 3.12+, FastAPI, Uvicorn và `mysql-connector-python`. Xem [README gốc](../README.md) để khởi động toàn bộ hệ thống. API đọc cấu hình `DB_*`, `CORS_ORIGINS` và `AUTH_SECRET` từ `.env` ở thư mục gốc.

## Xác thực & Phân quyền (RBAC)

- Đăng nhập bằng email + mật khẩu (`SHA2(..., 256)`) đối chiếu với bảng `user_account` (`account_status = 'active'`).
- Tự động phân giải vai trò theo các bảng con trong EERD: `candidate`, `employer` (gắn `company_id`, `company_name`, `job_title`), hoặc `administrator`.
- Mọi endpoint nghiệp vụ yêu cầu header `Authorization: Bearer <token>`.

## Danh sách Endpoint

| Method | Endpoint | Quyền | MySQL / Nghiệp vụ |
| --- | --- | --- | --- |
| GET | `/api/health/db` | Công khai | `SELECT 1` |
| POST | `/api/auth/login` | Công khai | Kiểm tra `user_account` + vai trò EERD, cấp Bearer token |
| GET | `/api/auth/demo-accounts` | Công khai | Danh sách tài khoản seed đang `active` để đăng nhập demo |
| GET | `/api/auth/me` | Đã đăng nhập | Thông tin hồ sơ người dùng hiện tại |
| GET | `/api/job-postings/form-options` | Đã đăng nhập | Đọc công ty, campaign (lọc `my_campaigns` cho employer), specialisation, ngày hiện tại |
| GET | `/api/job-postings/search` | Cả 3 vai trò | `CALL sp_search_job_postings` + gắn cờ `can_manage` / `can_toggle_status` |
| GET | `/api/job-postings/mine` | `employer` | Danh sách tin thuộc công ty và campaign của employer đăng nhập |
| GET | `/api/job-postings/{id}` | Cả 3 vai trò | `CALL sp_get_job_posting` + địa điểm làm việc (`work_location`) |
| POST | `/api/job-postings` | `employer` | Kiểm tra sở hữu công ty/campaign, `CALL sp_create_job_posting` |
| PUT | `/api/job-postings/{id}` | `employer` | Kiểm tra sở hữu tin/campaign, `CALL sp_update_job_posting` |
| DELETE | `/api/job-postings/{id}` | `employer` | Kiểm tra sở hữu tin, `CALL sp_delete_job_posting` |
| PATCH | `/api/job-postings/{id}/status` | `employer` (chủ tin) / `administrator` | `CALL sp_change_job_status` |
| GET | `/api/analytics/options` | Đã đăng nhập | Bộ lọc company / employer / candidate theo vai trò |
| GET | `/api/analytics/application-report` | `employer`, `administrator` | `CALL sp_report_job_applications` (employer tự khóa về `company_id` của mình) |
| GET | `/api/analytics/employer-budget` | `employer`, `administrator` | `SELECT fn_employer_recruitment_budget(...)` + danh sách `recruitment_need` |
| GET | `/api/analytics/candidate-acceptance` | `candidate`, `administrator` | `SELECT fn_candidate_acceptance_rate(...)` + lịch sử `application` |

POST và PUT trả bản ghi đã lưu; giá trị lương được trả dưới dạng chuỗi thập phân hoặc `null`; DELETE trả `204`. Lỗi nghiệp vụ (`SQLSTATE '45000'`) từ database được chuyển qua trường `detail` (HTTP `404` hoặc `422`).
