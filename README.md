# FrameBook · Quản lý lịch chụp

## Chạy trên máy tính

Dùng Node.js 24 trở lên. Mở thư mục chứa package.json trong VS Code, chạy `npm run dev` và truy cập http://localhost:3080. Trên Windows có thể mở start.bat. Dự án dùng SQLite tích hợp trong Node.js, không cần cài thêm gói. Sau khi sửa giao diện hãy tải lại trang. Nếu sửa actions.js, core.js hoặc server.js, dừng máy chủ bằng Ctrl+C rồi chạy lại.

Đăng ký tài khoản mới để quản lý lịch của mình. Mọi tài khoản đều là Photographer. Khách hàng là danh sách liên hệ và người đặt lịch là người gửi yêu cầu cho một gói cụ thể. Tài khoản có thể đặt dịch vụ của người khác.

## Sửa đúng chức năng

Mỗi nhánh chứa toàn bộ ứng dụng để chạy thử. Các nhánh bắt đầu từ cùng phiên bản develop. Trong từng thư mục, ui.js chứa giao diện và actions.js xử lý các thao tác thay đổi dữ liệu. Các trang chỉ đọc dùng dữ liệu chung do hàm view trong public/core.js cung cấp.

| Chức năng | Nhánh Git | Thư mục | Nội dung |
|---|---|---|---|
| Pass lịch | feat/pass | public/modules/pass | Gửi lời mời theo email, thông báo và bàn giao |
| Lịch làm việc | feat/schedule | public/modules/schedule | Lịch tháng, giờ bận, đặt lịch, cọc, album, phiếu PDF |
| Gói dịch vụ | feat/services | public/modules/services | Tạo và ẩn hoặc hiện gói |
| Sổ thu chi | feat/finance | public/modules/finance | Giao dịch, hạn mức, bộ lọc và CSV |
| Tổng quan | feat/dashboard | public/modules/dashboard | Chỉ số, biểu đồ, lịch sắp tới |
| Công việc | feat/tasks | public/modules/tasks | Tạo việc và đánh dấu hoàn thành |
| Khách hàng | feat/customers | public/modules/customers | Liên hệ từ lịch đã đặt |
| Tin nhắn | feat/messages | public/modules/messages | Hội thoại và gửi tin |
| Trang chủ, tìm kiếm và cho thuê | feat/catalog | public/modules/catalog | Danh sách, bộ lọc, chi tiết dịch vụ |
| Tài khoản | feat/auth | public/modules/auth | Form đăng nhập, đăng ký và giới thiệu. Phiên đăng nhập và mật khẩu nằm trong server.js |

Ví dụ cập nhật Pass lịch trong PowerShell khi thư mục làm việc đã sạch và chưa có nhánh cục bộ feat/pass.

```powershell
git fetch origin
git switch --track origin/feat/pass
git merge origin/develop
npm run dev
```

Sửa public/modules/pass/ui.js hoặc public/modules/pass/actions.js, chạy thử rồi dừng máy chủ. Nếu đã có nhánh trên máy, dùng `git switch feat/pass` và `git pull --ff-only` trước khi gộp develop.

```powershell
npm test
git add public/modules/pass
git commit -m "Cập nhật chức năng pass lịch"
git push origin feat/pass
```

Trên GitHub, mở Pull Request từ feat/pass vào develop. Khi bắt đầu lần sửa sau, đồng bộ lại với develop để nhận các thay đổi từ những module khác.

## Phần dùng chung

- public/index.html nạp các tệp giao diện trước public/start.js. public/app.js chứa menu, bảng định tuyến pages, biểu mẫu và hàm gọi API. public/style.css chứa kiểu hiển thị chung.
- Để thêm màn hình, tạo public/modules/ten-module/ui.js, nạp trong index.html, thêm tên trang vào links và pages trong app.js. Dùng tên thư mục chữ thường và dấu gạch ngang.
- Để thêm thao tác ghi, định nghĩa trong actions.js, đăng ký tên thao tác trong handlers của public/core.js và bổ sung test.js. Luôn kiểm tra chủ sở hữu dữ liệu ở phía máy chủ.
- Chạy `node preview.js` để tạo lại FrameBook.html dùng thử ngoại tuyến. Bản này dùng dữ liệu mẫu trong bộ nhớ, tải lại sẽ đặt lại dữ liệu. Chỉnh mã nguồn trong public/modules thay vì sửa HTML được sinh ra.

## Dữ liệu khi nâng cấp

Dừng máy chủ và sao lưu framebook.db trước khi cập nhật. Giữ tệp này cùng cấp với server.js hoặc dùng biến DB_FILE trỏ đến tệp cũ. Khi đọc dữ liệu cũ, hệ thống giữ ID, mật khẩu, lịch, tiền cọc, thu chi và đánh giá. Vai trò cũ được chuyển thành Photographer, bao gồm tài khoản quản trị cũ. Tài khoản đã khóa vẫn bị khóa. Bài đăng cũ được giữ trong dữ liệu gốc và không được trả về qua API. Không có màn hình hay báo cáo công nợ.

Chọn Lịch cá nhân → Khác → Pass lịch trên lịch chụp đã nhận hoặc nhập tay. Điền email đăng nhập, tên và số điện thoại của nhân viên. Email xác định người nhận. Khi nhân viên mở Thông báo, họ có thể xem hoá đơn, nhận hoặc từ chối. Người gửi có thể thu hồi trước khi bàn giao. Hộp thư cập nhật sau khoảng 6 giây khi cửa sổ đang hoạt động và không có biểu mẫu mở.

Chỉ gửi sau khi nhận cọc. Khi nhân viên đồng ý, khoản cọc trở thành hoa hồng của người giao. Nếu chưa ghi đủ, hệ thống ghi phần thiếu vào ngày nhận lịch. Phần còn lại là giá dịch vụ trên hoá đơn nhân viên và được ghi thu một lần khi hoàn thành. Đây là ghi sổ nội bộ. Không có chuyển tiền qua ngân hàng. Chi phí mới do nhân viên quản lý. Chi phí đã phát sinh giữ nguyên chủ cũ.

Lần khởi động đầu tiên xoá dữ liệu ứng tuyển, duyệt, giá pass và lịch sử bàn giao theo cơ chế cũ. Lịch, chủ hiện tại và giao dịch đã ghi được giữ nguyên. KPI là mục tiêu thu nhập tháng tính theo khoản thu trừ hoàn tiền.

Máy chủ chỉ lắng nghe tại 127.0.0.1. Dữ liệu khởi tạo có tài khoản mẫu dùng chung. Chỉ dùng để chạy cục bộ. Không đưa tệp cơ sở dữ liệu vào Git.

## Tổng quan và hoá đơn

- Job đã nhận gồm các lịch có dịch vụ đang phụ trách và đã xác nhận, kể cả lịch hoàn thành. Loại trừ lịch huỷ, thời gian bận và yêu cầu đang chờ. Job đã pass chỉ tăng khi bàn giao thành công.
- Job tháng này tính theo ngày chụp. Tiền thu tháng này tính theo ngày giao dịch, gồm cả khoản thu riêng và trừ hoàn tiền trong tháng. Số job tích luỹ bằng số job đã nhận cộng số job đã pass. Tổng tiền tích luỹ chỉ gồm khoản thu gắn với job trừ hoàn tiền, bỏ qua chi phí phát sinh và giao dịch riêng. Biểu đồ gồm tháng hiện tại và 5 tháng trước, trong đó hoàn tiền là khoản chi.
- Vào Tổng quan → Tài khoản nhận cọc, nhập tên và số tài khoản MB Bank của bạn một lần. Kiểm tra thông tin người nhận bằng ứng dụng ngân hàng trước khi gửi khách. Cấu hình được lưu theo người dùng trong SQLite.
- Chọn Lịch cá nhân → Hoá đơn → Sao chép để dán ảnh vào tin nhắn. Dùng Tải ảnh nếu trình duyệt chặn bộ nhớ tạm. Mã QR tạo tại máy cho số cọc chưa nhận. Việc tạo mã không xác nhận đã chuyển tiền. Chỉ cập nhật Đã cọc sau khi kiểm tra giao dịch.

### Ảnh và lượt thích gói dịch vụ

- Ba banner lần lượt dùng `public/0.webp`, `public/4.webp` và `public/3.webp`. Bảy gói mẫu dùng các tệp riêng `public/sample-1.webp` đến `public/sample-7.webp` theo mã gói.
- Trong Gói dịch vụ, chọn Tạo gói hoặc Thêm ảnh / Đổi ảnh. Trình duyệt nén một ảnh JPG, PNG hoặc WebP tối đa 20 MB thành WebP. Khi chưa có ảnh, gói thật hiển thị tên trên nền xanh. Máy chủ lưu ảnh riêng trong bảng `fb_covers`. Neon tự tạo bảng khi tải ảnh lần đầu với quyền CREATE. Sao lưu cả bảng này cùng dữ liệu ứng dụng.
- Trang chủ hiển thị tối đa 20 gói chụp công khai, ưu tiên số lượt thích rồi mã gói mới nhất. Gói mẫu và thiết bị nằm trong danh mục tương ứng. Mỗi tài khoản được tính một lượt thích cho mỗi gói thật. Tim của khách chưa đăng nhập hoặc gói mẫu chỉ lưu trên thiết bị.

### Giao diện và cắt ảnh

Tài khoản quản trị hiện tại mở **Không gian làm việc → Giao diện** để chỉnh ba ảnh bìa, thử bảng màu hoặc tự chọn màu chủ đạo, điểm nhấn và nền trang. Chọn **Lưu màu** để công khai, **Bỏ thay đổi** để huỷ bản xem thử. Trên trang chủ, admin cũng có thể chọn chấm chuyển ảnh rồi bấm **Sửa ảnh bìa**. Khôi phục ảnh hoặc màu mặc định là hai thao tác độc lập.

Ảnh bìa dùng khung 5:2, gói dịch vụ 4:3 và ảnh đại diện 1:1. Kéo ảnh để căn, phóng to rồi chỉnh ngang/dọc, xoay hoặc thay đổi ánh sáng và màu. Mỗi lần lưu chỉ giữ phần đã cắt. Giữ lại ảnh gốc nếu muốn lấy lại vùng bên ngoài khung. Ảnh bìa sử dụng các khoá âm trong fb_covers và không thay ảnh gói dịch vụ.
