# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
Cá nhân và người thân trong gia đình cần xem lịch âm Việt Nam hằng ngày và quản lý chung danh sách ngày giỗ cố định theo âm lịch trên cả máy tính lẫn điện thoại.

## Product Purpose
Hiển thị lịch âm Việt Nam chuẩn xác theo múi giờ UTC+7, lưu giữ danh sách ngày giỗ theo âm lịch, quy đổi chính xác sang ngày dương lịch của từng năm và xuất file `.ics` (nhắc trước 7 ngày) để nhập vào Google Calendar. Thành công khi người dùng và gia đình không bỏ lỡ ngày giỗ nào và đồng bộ dữ liệu nhanh giữa máy tính với điện thoại mà không cần tài khoản hay dịch vụ trung gian.

## Positioning
- Hoàn toàn không quảng cáo, không đăng nhập/backend, dữ liệu 100% thuộc về người dùng.
- Tính lịch âm Việt Nam chuẩn UTC+7 (thuật toán TS. Hồ Ngọc Đức / Jean Meeus), tự xử lý đúng ngày 30 tháng thiếu và tháng nhuận khi quy đổi sang `.ics`.
- Chuyển dữ liệu nhanh giữa máy tính và điện thoại bằng nhiều cách linh hoạt: file `.json`, mã Base64 (UTF-8), và đồng bộ 1 chạm qua Google Apps Script cá nhân (`drive.file`).

## Operating Context
Sử dụng trên trình duyệt máy tính (Chrome/Edge có File System Access API và fallback tải/chọn file) và trình duyệt điện thoại, phối hợp với Google Calendar (nhập file `.ics` định kỳ hằng năm), file sao lưu `ngay-gio.json`, mã Base64 copy/dán qua ứng dụng nhắn tin, và Google Drive cá nhân (tùy chọn qua Google Apps Script).

## Capabilities and Constraints
- **Chức năng hiện có:** lịch âm Việt Nam UTC+7, quản lý danh sách ngày giỗ lưu cục bộ (`localStorage`), mở/lưu file `.json` (có tùy chọn lưu kèm `driveScriptUrl`, không lưu mã bí mật), xuất/nhập Base64 UTF-8, đồng bộ Google Drive qua Apps Script cá nhân (`drive.file`, xác thực mã bí mật trước khi lưu), xuất file `.ics` nhắc trước 7 ngày (`TRIGGER:-P7D`) với `UID` ổn định.
- **Ràng buộc bền vững:** luôn là web app tĩnh triển khai trên GitHub Pages, không backend/database, không đăng nhập hay theo dõi người dùng; giao diện và nội dung chỉ dùng tiếng Việt (không cần đa ngôn ngữ).
- **Quyết định còn mở:** phạm vi có mở rộng thêm tính năng ngoài lịch âm & ngày giỗ hay không chưa được khóa cứng, sẽ cân nhắc theo nhu cầu thực tế.

## Brand Commitments
- Tên sản phẩm: **Âm Lịch Hôm Nay**.
- Ngôn ngữ: tiếng Việt, giọng điệu rõ ràng, thực dụng, đề cao quyền riêng tư và quyền làm chủ dữ liệu.

## Evidence on Hand
- Mã nguồn ứng dụng hiện có (`src/lunar.ts`, `src/storage.ts`, `src/driveSync.ts`, `src/ics.ts`, `src/main.ts`, `README.md`) cùng bộ unit test (`vitest`) bao phủ thuật toán lịch âm, lưu trữ JSON/Base64, đồng bộ Drive và xuất `.ics`.
- Chưa có số liệu sử dụng công khai hay đánh giá từ bên ngoài — không bịa đặt.

## Product Principles
1. **Riêng tư và làm chủ dữ liệu:** không backend, không đăng nhập, không quảng cáo hay theo dõi; mã bí mật không bao giờ được xuất ra file hay Base64.
2. **Chính xác theo lịch âm Việt Nam (UTC+7):** xử lý minh bạch tháng đủ/thiếu, ngày 30 và tháng nhuận khi quy đổi ngày giỗ.
3. **Chuyển dữ liệu mượt giữa máy tính và điện thoại:** luôn giữ thao tác gọn nhẹ qua `.json`, Base64 hoặc Drive cá nhân.
4. **Tương thích ngược với dữ liệu người dùng:** mọi nâng cấp định dạng lưu trữ phải đọc được file `ngay-gio.json` cũ.
