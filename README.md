# Âm Lịch Hôm Nay

Web app tĩnh (static frontend) hiển thị lịch âm Việt Nam chuẩn xác theo múi giờ **UTC+7**, quản lý danh sách ngày giỗ cố định theo âm lịch ngay trên máy tính/điện thoại (`.json`), và chuyển đổi sang file `.ics` để nhập nhắc nhở (trước 1 tuần) vào Google Calendar — **không cần backend, không cần đăng nhập Google**.

## Tính năng chính
- **Lịch Âm Việt Nam chuẩn xác (UTC+7):** Tính trực tiếp trên trình duyệt bằng thuật toán thiên văn TS. Hồ Ngọc Đức (Julian Day Number + công thức Jean Meeus), xử lý đúng tháng đủ/thiếu, tháng nhuận và các năm lệch múi giờ với lịch Trung Quốc.
- **Lưu & đồng bộ file trên máy (`.json`):** Mở và lưu đè trực tiếp trên Chrome/Edge (File System Access API), tự động fallback sang tải/chọn file `.json` trên các trình duyệt khác và điện thoại, kèm bản sao tạm trong `localStorage`.
- **Đồng bộ 1 chạm lên Google Drive (tùy chọn, không đăng nhập):** Kết nối qua Google Apps Script cá nhân (`☁️ Drive`), lưu cấu hình cục bộ trong `localStorage` để bấm 1 lần tải/lưu thẳng file `ngay-gio.json` trên Drive từ cả máy tính lẫn điện thoại.
- **Xuất file `.ics` cho Google Calendar:** Quy đổi danh sách ngày giỗ sang ngày dương lịch của năm bất kỳ, đặt nhắc trước **7 ngày** (`TRIGGER:-P7D`), có `UID` ổn định để cập nhật đè khi nhập lại trong cùng năm.
- **Giao diện tối ưu cho cả máy tính và điện thoại:** Thanh 3 tab dưới cùng trên mobile (`Lịch`, `Ngày giỗ`, `Xuất .ics`).

## Phát triển & Kiểm thử

```bash
npm install
npm run dev      # Chạy server phát triển tại localhost
npm test         # Chạy unit test (Vitest)
npm run build    # Kiểm tra TypeScript và build ra thư mục dist/
```

## Deploy lên GitHub Pages
1. Build ra `dist/` với `npm run build` (đã cấu hình `base: './'`).
2. Có thể dùng sẵn GitHub Actions workflow tại `.github/workflows/deploy.yml` (trong Settings → Pages chọn **GitHub Actions**), hoặc đẩy trực tiếp nội dung thư mục `dist/` lên nhánh `gh-pages`.
