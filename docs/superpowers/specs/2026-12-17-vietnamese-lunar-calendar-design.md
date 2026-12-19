# Thiết kế: Âm Lịch Hôm Nay & Nhắc Ngày Giỗ Google Calendar (.ics)

## 1. Mục tiêu & Phạm vi
- **Bản chất:** Web app tĩnh (static frontend) đóng vai trò hiển thị lịch âm Việt Nam chuẩn xác và chuyển đổi danh sách ngày giỗ cố định theo âm lịch sang file `.ics` để nhập vào Google Calendar.
- **Không làm (Non-goals):** Không đăng nhập Google, không backend/database, không gọi API bên thứ ba, không nhồi nhét thông tin lịch vạn niên phức tạp.
- **Tránh tuyệt đối (Anti-goals):** Không dùng dữ liệu lịch Trung Quốc (UTC+8); không làm mất dữ liệu khi xóa cache trình duyệt; không sinh file `.ics` sai chuẩn khiến Google Calendar từ chối hoặc bỏ qua báo nhắc.

## 2. Hướng xây dựng đã chọn
- **Đã chọn:** **Vite + TypeScript** (DOM thuần không framework UI), build ra `dist/` với `base: './'` để deploy ngay lên GitHub Pages.
- *(Các hướng đã cân nhắc và bỏ qua: HTML/CSS/JS thuần không build; Single-file HTML.)*

## 3. Thành phần chính
1. **Lõi Lịch Âm Việt Nam (`src/lunar.ts`)**
   - Thuật toán thiên văn TS. Hồ Ngọc Đức (Julian Day Number + công thức Jean Meeus) tính cố định theo múi giờ **UTC+7** (kinh tuyến 105° Đông).
   - Hỗ trợ chuyển đổi 2 chiều Dương lịch ↔ Âm lịch, tính Can Chi năm, và quy đổi danh sách ngày giỗ theo năm dương lịch.
2. **Quản lý Danh sách Ngày Giỗ & Lưu File Trên Máy (`src/storage.ts`)**
   - Dữ liệu lưu đúng `id`, `name`, `lunarDay` (1–30), `lunarMonth` (1–12) trong file `ngay-gio.json` (`version: 1`).
   - Hỗ trợ File System Access API (Chrome/Edge) để mở/ghi đè trực tiếp file trên máy, tự động fallback sang `<input type="file">` và tải Blob `.json` trên các trình duyệt khác (Firefox/Safari/di động), kèm cache `localStorage`.
3. **Chuyển đổi & Xuất `.ics` (`src/ics.ts`)**
   - Xuất chuẩn RFC 5545 với `\r\n`, line folding theo 75 octets an toàn UTF-8, sự kiện cả ngày (`VALUE=DATE`), `VALARM` nhắc trước 1 tuần (`TRIGGER:-P7D`), `UID` ổn định theo `<id>-<năm>@alhomnay.local`.
4. **Quy tắc trường hợp đặc biệt**
   - Ngày 30 âm lịch rơi vào tháng thiếu (29 ngày): tự động chuyển sang ngày 29 âm lịch và gắn ghi chú cảnh báo.
   - Năm có tháng nhuận: tính theo tháng chính (không nhuận), không nhân đôi sự kiện.
   - Ngày giỗ vắt qua giao thừa dương lịch: quét đủ năm âm `Y-1`, `Y`, `Y+1` và lọc mọi ngày rơi trong `01/01/Y → 31/12/Y`.
5. **Giao diện (Desktop 2 cột + Mobile Bottom-Tab)**
   - Desktop: Lịch tháng bên trái + Danh sách ngày giỗ và Xuất `.ics` bên phải.
   - Mobile (`<= 768px`): Thanh 3 tab dưới cùng (`Lịch`, `Ngày giỗ`, `Xuất .ics`), ô lịch dùng chấm đỏ báo ngày có giỗ, danh sách xem trước dạng thẻ xếp dọc.
