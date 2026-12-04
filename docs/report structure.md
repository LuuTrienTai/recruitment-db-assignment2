### **Đề xuất cấu trúc Section – Subsection cho PDF Report**

#### **0\. Front Matter (Trang bìa & Tổng quan)**

* **Title Page**: Tên môn học, tên đề tài, mã lớp, danh sách thành viên (MSSV \+ Họ tên).  
* **Table of Contents**  
* **Team Member Contributions**: Bảng phân công công việc rõ ràng (đặc biệt chỉ rõ mỗi thành viên phụ trách phần nào trong mục **2** để đáp ứng yêu cầu *“Every student in the group MUST write at least one statement in part 2”*).

---

#### **1\. Create Tables and Sample Data (3 points)**

* **1.1 Database Schema Implementation (2 points)**  
  * Kiến trúc DBMS sử dụng (MySQL / MS SQL Server) & sơ đồ quan hệ (tham chiếu lại từ Assignment 1).  
  * SQL `CREATE TABLE` cho **tất cả** các bảng:  
    * Primary Key, Foreign Key constraints.  
    * Data constraints (`NOT NULL`, `UNIQUE`, `DEFAULT`, kiểu dữ liệu).  
    * Semantic constraints (`CHECK` hoặc `TRIGGER` — lưu ý giải thích rõ ràng ràng buộc nào dùng `CHECK` thì không dùng `TRIGGER`).  
* **1.2 Sample Data (1 point)**  
  * SQL `INSERT` dữ liệu mẫu có ý nghĩa cho tất cả các bảng (**tối thiểu 5 dòng/bảng**).  
  * Ảnh chụp / kết quả kiểm tra số lượng dòng và dữ liệu thực tế trong DB.

---

#### **2\. Triggers, Stored Procedures, and Functions (4 points)**

* **2.1 Stored Procedures for Insert, Update, and Delete (1 point)**  
  * **2.1.1 Job Posting CRUD Procedures**  
    * Bảng được chọn để thao tác (ví dụ: `JobPosting`).  
    * `INSERT` procedure: mô tả tham số, validation logic, các thông báo lỗi cụ thể (không dùng lỗi chung chung).  
    * `UPDATE` procedure: mô tả tham số, validation logic, xử lý lỗi cụ thể.  
    * `DELETE` procedure: nêu rõ **khi nào cho phép xóa / không cho phép xóa**, lý do và mục đích nghiệp vụ.  
    * Kèm SQL code \+ test cases (trường hợp hợp lệ & trường hợp báo lỗi).  
  * **2.1.2 Change Job Status Procedure**  
* **2.2 Triggers (1 point)**  
  * **2.2.1 Business Constraint Trigger**  
    * Phát biểu business constraint cần trigger để enforce (không thể check bằng `CHECK` trong `CREATE TABLE`).  
    * Phân tích các thao tác DML (`INSERT` / `UPDATE` / `DELETE`) có thể vi phạm.  
    * SQL code của trigger(s) \+ test cases minh họa.  
  * **2.2.2 Derived Attribute Trigger**  
    * Thuộc tính suy dẫn (derived attribute) được chọn.  
    * Phân tích các thao tác DML làm thay đổi giá trị thuộc tính này (và thứ tự tính toán nếu phụ thuộc vào derived attribute khác).  
    * SQL code của trigger(s) \+ test cases minh họa trước/sau khi chạy DML.  
* **2.3 Query Stored Procedures (1 point)**  
  * **Procedure 1 (Multi-table Query)**: Truy vấn từ \>= 2 bảng, có `WHERE` và `ORDER BY`, nhận tham số đầu vào cho `WHERE` (liên quan đến bảng ở mục 2.1).  
  * **Procedure 2 (Aggregate Query)**: Có hàm tổng hợp (`COUNT`, `SUM`, `AVG`, ...), `JOIN` \>= 2 bảng, `WHERE`, `GROUP BY`, `HAVING`, `ORDER BY`, nhận tham số đầu vào cho `WHERE`/`HAVING`.  
  * Kèm SQL code \+ sample data & kết quả thực thi.  
* **2.4 Functions (1 point)**  
  * **Function 1** & **Function 2**: Mỗi function trình bày rõ:  
    * Mục đích, tham số đầu vào & validation.  
    * Giải thích logic sử dụng `CURSOR`, `IF` / `LOOP` và câu truy vấn lấy dữ liệu.  
    * SQL code \+ test cases minh họa kết quả trả về.

---

#### **3\. Application Implementation (3 points)**

* **3.0 System Architecture & Database Connection**  
  * Tech stack (Frontend, Backend, DBMS) và cách ứng dụng kết nối thực tế tới database ở Phần 1\.  
* **3.1 Insert / Update / Delete Screen (1 point)**  
  * Giao diện thực hiện thêm/sửa/xóa cho bảng ở mục 2.1 (gọi trực tiếp các stored procedure ở mục 2.1).  
  * Ảnh chụp màn hình \+ giải thích validation & hiển thị thông báo lỗi cụ thể.  
* **3.2 Data List, Search, Sort & Management Interface (1 point)**  
  * Giao diện hiển thị danh sách dữ liệu từ stored procedure ở mục 2.3 (liên quan đến bảng ở mục 2.1).  
  * Các chức năng: tìm kiếm (truyền tham số vào `WHERE`/`HAVING`), sắp xếp (sort), cập nhật & xóa trực tiếp từ danh sách, xử lý lỗi logic.  
  * Ảnh chụp màn hình minh họa.  
* **3.3 Additional Procedure / Function Interface (1 point)**  
  * Giao diện minh họa ít nhất 1 stored procedure (từ 2.3) hoặc function (từ 2.4) khác.  
  * Ảnh chụp màn hình \+ luồng hoạt động.

---

#### **4\. Conclusion (Ngắn gọn)**

* Tóm tắt những gì nhóm đã hoàn thành và hướng phát triển (nếu có).

