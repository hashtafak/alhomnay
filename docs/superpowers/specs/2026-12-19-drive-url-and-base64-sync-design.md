# Thiết kế: Lưu `URL Web App` vào JSON & Xuất/Nhập Base64

**Ngày:** 2026-12-19
**Trạng thái:** Đã duyệt (Phương án A)

## Mục tiêu & Lý do
- Giúp chuyển nhanh danh sách ngày giỗ kèm `URL Web App (Google Apps Script)` từ máy tính sang điện thoại qua file `.json` hoặc copy/paste mã **Base64**, **không bao giờ lưu mã bí mật (`token`)**.
- Xác thực mã bí mật trực tiếp với Google Apps Script ngay lúc bấm lưu để báo lỗi liền nếu sai mã hoặc sai URL.

## Phạm vi & Ràng buộc
- **Làm:**
  1. Thêm trường tùy chọn `driveScriptUrl?: string` vào `StoredMemorialFile` khi xuất file `.json` và mã Base64 (chỉ gắn khi có URL; tuyệt đối không chứa `token`).
  2. Thêm bộ mã hóa/giải mã Base64 hỗ trợ UTF-8 chuẩn (`TextEncoder` / `TextDecoder`) giữ nguyên tiếng Việt có dấu.
  3. Khi nhập file `.json` hoặc mã Base64 có `driveScriptUrl`:
     - Nếu máy hiện tại đã cấu hình đúng URL đó kèm mã bí mật → giữ nguyên cấu hình đang hoạt động.
     - Nếu chưa có mã bí mật (hoặc URL khác) → điền sẵn URL vào ô `URL Web App`, mở hộp thoại **Đồng bộ & Cài đặt** và focus vào ô **Mã bí mật**; chưa kích hoạt đồng bộ cho đến khi xác thực thành công.
  4. Khi bấm **Lưu cấu hình** trong mục Google Drive → gọi kiểm tra trực tiếp lên Apps Script với `(scriptUrl, token)`. Sai mã bí mật hoặc lỗi kết nối sẽ báo lỗi ngay trong hộp thoại và không lưu; hợp lệ mới lưu `localStorage` và kích hoạt đồng bộ.
  5. Mở rộng hộp thoại `driveModal` thành **Đồng bộ & Cài đặt** gồm 2 mục: **(1) Đồng bộ qua Google Drive** và **(2) Xuất / Nhập nhanh bằng mã Base64**.
- **Không làm:** Không lưu `token` vào JSON/Base64; không sửa `Code.gs` của Apps Script; không thêm tab thứ 4 hay thư viện ngoài.
- **Tương thích ngược:** File `ngay-gio.json` cũ (mảng thuần hoặc `{ version: 1, events }`) vẫn mở bình thường.

## Phương án đã chọn
- **Phương án A (đã chọn):** Gộp Google Drive và Base64 vào chung 1 hộp thoại **Đồng bộ & Cài đặt** (mở rộng `driveModal`), giữ gọn thanh `topbar` trên desktop và `mobile-file-card` trên mobile.
- *Đã loại:* Phương án B (thêm nút Base64 riêng ở ngoài làm chật `topbar` và tách rời cấu hình đồng bộ) và Phương án C (tách thành tab/card thứ 4 làm thay đổi bố cục lớn).
