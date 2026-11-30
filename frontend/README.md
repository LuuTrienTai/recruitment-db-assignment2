# Frontend — TalentHub Web

React 19, React Router (`react-router-dom`), Vite 7, Bootstrap 5 và `@phosphor-icons/react` (Node.js >= 22.12). Xem [README gốc](../README.md) để khởi động database, API và web.

## Lệnh phát triển

- `npm ci`: cài dependencies theo lockfile.
- `npm run dev`: mở dev server tại cổng `5173`.
- `npm run build`: kiểm tra và đóng gói bản build production (`dist/`).

Nếu API chạy ở URL khác mặc định `http://localhost:8000`, tạo `frontend/.env` từ `frontend/.env.example` và chỉnh `VITE_API_BASE_URL`; đồng thời cập nhật `CORS_ORIGINS` trong `.env` gốc nếu cần.

## Các Route theo Phần 3 & Phân quyền

| Route | Mục đề bài | Vai trò được phép | Chức năng chính |
| --- | --- | --- | --- |
| `/login` | Xác thực | Tất cả | Đăng nhập email/mật khẩu hoặc chọn nhanh tài khoản demo 3 vai trò |
| `/jobs` | Mục 3.2 | `candidate`, `employer`, `administrator` | Tìm kiếm, lọc, sắp xếp (`sp_search_job_postings`), xem chi tiết (`sp_get_job_posting`), chuyển chế độ Cards/Table; sửa/xóa/đóng-mở theo quyền |
| `/employer/postings` | Mục 3.1 | Chỉ `employer` | Bảng quản lý tin thuộc công ty & campaign của employer đang đăng nhập |
| `/employer/postings/new` | Mục 3.1 | Chỉ `employer` | Tạo tin tuyển dụng mới (`sp_create_job_posting`), khóa công ty theo employer |
| `/employer/postings/:id/edit` | Mục 3.1 | Chỉ `employer` (chủ sở hữu) | Cập nhật / xóa tin tuyển dụng (`sp_update_job_posting`, `sp_delete_job_posting`) |
| `/analytics` | Mục 3.3 | Cả 3 vai trò (nội dung theo quyền) | `candidate`: `fn_candidate_acceptance_rate`; `employer`: `sp_report_job_applications` + `fn_employer_recruitment_budget`; `administrator`: cả 3 tab toàn hệ thống |
