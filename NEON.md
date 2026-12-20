# FrameBook với PostgreSQL

Dùng Node 24 trở lên, chạy tại thư mục gốc. Cài thư viện bằng `npm install pg@8 dotenv@18`. Trên PowerShell có thể dùng npm.cmd. Đặt DATABASE_URL trong .env riêng với sslmode=verify-full. Không đưa .env hay SQLite lên GitHub.

1. Dừng server SQLite, giữ bản sao lưu và kiểm tra đúng dự án Neon.
2. Chạy `node migrate-neon.js`. Script mở framebook.db ở chế độ chỉ đọc, kiểm tra admin và dữ liệu, ghi thử trong một giao dịch rồi hoàn tác.
3. Đối chiếu máy chủ và số lượng. Chạy `node migrate-neon.js --apply` một lần để lưu. Bảng fb_accounts giữ thông tin xác thực, fb_state lưu dữ liệu ứng dụng dạng JSONB cùng mã admin, fb_sessions lưu phiên mới. Tám tài khoản demo bị khóa. Script từ chối thay bảng có sẵn.
4. Chạy `node neon-server.js` và đăng nhập lại. Kiểm tra lịch và thu chi. Lệnh node server.js vẫn dùng SQLite độc lập, không đồng bộ với PostgreSQL. Không nhập thêm dữ liệu ở cả hai nơi.
5. Nếu triển khai Render, dùng Node 24+, build command `npm install pg@8 dotenv@18`, start command `node neon-server.js`, NODE_ENV=production và DATABASE_URL đặt riêng trên máy chủ. Không chạy migration trên Render.

Dành cho nhóm nhỏ. Các thao tác ghi khóa dòng fb_state và lưu lại toàn bộ trạng thái. Trước khi mở đăng ký công khai cần rà soát dữ liệu mẫu, giới hạn tần suất đăng nhập và xác minh email.

Kiểm thử riêng không dùng Neon thật bằng `npm install --no-save @electric-sql/pglite` rồi `node --test test.js check-neon.js`.
