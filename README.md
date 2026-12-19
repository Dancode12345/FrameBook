# FrameBook • Quản lý lịch chụp và chi tiêu

## Chạy trên Windows

1. Cài Node.js 24 từ https://nodejs.org/ rồi giải nén toàn bộ thư mục.
2. Nhấp đúp start.bat hoặc mở PowerShell ở thư mục này và chạy node server.js.
3. Mở http://127.0.0.1:3080 và giữ cửa sổ máy chủ đang chạy. Không cần npm install.
4. Dừng bằng Ctrl+C. Dữ liệu lưu trong framebook.db. Khi cần làm mới dữ liệu mẫu, dừng máy chủ rồi đổi tên file này để giữ bản sao và chạy lại. Phiên đăng nhập kết thúc khi dừng máy chủ hoặc sau 8 giờ.
5. Chạy node --test test.js để kiểm thử. Chạy node preview.js để tự xuất FrameBook.html. Bản HTML dùng dữ liệu trong bộ nhớ và nút chọn vai trò. Mục yêu thích lưu theo trình duyệt. Chỉ bản máy chủ hỗ trợ đăng ký và lưu dữ liệu chung.

## Thử theo vai trò

Vào Đăng nhập để chọn nhanh. Tài khoản mẫu có email demo0@frame.test đến demo7@frame.test, mật khẩu chung Framebook!26. Thứ tự là Minh Anh, Duy Đan, Mộc Studio, Lens House, Admin, An Nhiên, Quang Vũ và Trần Hải. Tại Tổng quan chọn Đổi vai trò mẫu. Nếu mở nhiều vai trò đồng thời, dùng các hồ sơ trình duyệt riêng và tải lại để xem dữ liệu mới.

- Khách hàng chọn Nhiếp ảnh gia, mở gói Chiều bên biển, chọn thời gian tương lai, ghi địa điểm và gửi yêu cầu. Chuyển sang Nhiếp ảnh gia, xem Lịch hẹn rồi xác nhận. Nếu có nhiều yêu cầu cùng giờ chỉ một yêu cầu được xác nhận.
- Pass lịch mẫu #2. Nhiếp ảnh gia chọn Pass lịch rồi Ứng tuyển. Chuyển sang Studio, duyệt Duy Đan. Chuyển sang Khách hàng, chọn Đồng ý chuyển. Vào lại Nhiếp ảnh gia để xem lịch đã nhận. Thù lao ghi riêng để hai bên tự đối soát.
- Lịch #1 giá 1.500.000 đồng có cọc 500.000 đồng. Vai trò Nhiếp ảnh gia vào Thu chi, ghi thêm khoản thu 1.000.000 đồng gắn đúng #1. Kiểm tra công nợ và xuất CSV. Chi phí không trừ vào số khách phải trả. Ghi nhận tiền thủ công, không xử lý chuyển tiền hay hoàn cọc.
- Cho thuê dùng quy trình đặt theo giờ của đối tác. Mỗi đối tác chỉ nhận một lịch cùng lúc. Chưa quản lý số lượng tồn theo từng thiết bị.
- Dùng Gửi album để đính kèm đường dẫn HTTPS đã chia sẻ đúng quyền. Ảnh không được tải lên máy chủ. Sau khi hoàn thành, khách có thể đánh giá. Phiếu PDF dùng hộp thoại in của trình duyệt.
- Quản trị viên quản lý tài khoản, ẩn gói, gỡ bài cộng đồng và xem nhật ký. Tài khoản cá nhân đăng ký mới không có tùy chọn quyền quản trị.

## Phạm vi

Bản thử trên máy có tài khoản quản trị mẫu công khai. Không đưa trực tiếp lên Internet, không nhập dữ liệu khách thật. Chỉ dùng người dùng và giao dịch giả lập. Giao diện HTML/CSS/JavaScript, Node.js và SQLite, lưu trạng thái nghiệp vụ dưới dạng JSON trong SQLite. Chưa tối ưu cho tải lớn. Ảnh minh họa tạo bằng AI theo danh mục. Font Be Vietnam Pro, Playfair Display và biểu tượng Lucide đi kèm giấy phép trong public.

Trước khi vận hành cần loại bỏ đăng nhập nhanh và dữ liệu mẫu, cấu hình bảo mật máy chủ, kiểm tra quyền riêng tư và phân quyền lại, thêm sao lưu, phục hồi tài khoản, kiểm thử tải và cấu hình triển khai. Các chức năng còn ngoài phạm vi gồm thanh toán trực tuyến, Google OAuth, OTP, thông báo tức thời, lưu trữ ảnh riêng, ký hợp đồng, đồng bộ lịch, bản đồ, AI, lương và hoa hồng, gói thuê bao và quản lý nhiều chi nhánh.

## Lịch và chi tiêu trên nhánh develop

Chạy npm run dev với Node.js 24. Chọn Đăng nhập → Nhiếp ảnh gia để dùng thử hoặc đăng ký tài khoản nhiếp ảnh gia riêng. Dữ liệu cũ không cần tạo lại. Các khoản thu chi cũ chưa có danh mục hiển thị là Khác cho tới khi bạn phân loại lại.

- Tạo lịch trực tiếp cho khách liên hệ ngoài website. Giá chốt và tiền cọc tính bằng đồng. Cọc được ghi vào ngày nhập, độc lập với ngày chụp. Lịch trực tiếp có thể sửa khi đã nhận, không hỗ trợ pass vì khách ngoài hệ thống chưa có tài khoản để duyệt. Lịch đặt qua website vẫn có luồng pass như trước.
- Lịch làm việc lọc theo tháng, ngày, trạng thái, địa điểm hoặc tên khách. Kiểm tra trùng giờ khi thêm và sửa. Giờ dùng múi giờ Việt Nam.
- Sổ thu chi có hạn mức từng tháng và phân loại chi tiêu. Tổng trên đầu trang áp dụng cho cả tháng, danh sách và CSV áp dụng bộ lọc. Ghi khoản chi không giảm số tiền khách nợ. Hủy giao dịch là loại khỏi tổng hợp và cập nhật lại công nợ, không thực hiện hoàn tiền ngân hàng.
- Công nợ tổng hợp tất cả các tháng cho lịch đã xác nhận đến hoàn thành. Khi hủy lịch đã có cọc, ghi khoản hoàn thực tế vào sổ chi nếu có. Các khoản đã thu vẫn nằm trong sổ.
