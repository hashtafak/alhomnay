# Thiết kế: Cài đặt PWA (`pwa_install`) & Chạy Ngoại Tuyến

**Ngày:** 2026-12-19
**Trạng thái:** Đã duyệt (Phương án A)

## Mục tiêu & Lý do
- Cho phép cài **Âm Lịch Hôm Nay** lên màn hình chính điện thoại (Android, iPhone) và máy tính như ứng dụng độc lập (`standalone`, không thanh địa chỉ).
- Chạy **offline 100%** sau lần mở đầu tiên (lịch âm, danh sách ngày giỗ, xuất `.ics` không cần mạng) và tự cập nhật âm thầm (`autoUpdate`) mỗi khi có bản mới trên GitHub Pages.

## Phạm vi & Ràng buộc
- **Làm:**
  1. Dùng `vite-plugin-pwa` (`devDependency`) tự sinh `manifest.webmanifest` và Service Worker (`sw.js`) theo đúng đường dẫn tương đối (`start_url: './'`, `scope: './'`) cho GitHub Pages (`base: './'`).
  2. Precache toàn bộ HTML, JS, CSS, SVG, PNG và font `Be Vietnam Pro` (`.woff`/`.woff2`); không cache request tới `script.google.com`.
  3. Tạo bộ icon đồng nhất **Giấy Dó (`#FAF8F5`) & Đỏ Son (`#B83B2A`)**: `public/favicon.svg`, `public/icons/icon-192.png`, `public/icons/icon-512.png`, `public/icons/icon-512-maskable.png`, `public/icons/apple-touch-icon.png` (`180×180`).
  4. Thêm `src/pwa.ts`: đăng ký SW, phát hiện `standalone`, bắt `beforeinstallprompt` (cài 1 chạm trên Android/Desktop), và nhận diện iOS Safari để hiện hướng dẫn 2 bước (*Chia sẻ → Thêm vào Màn hình chính*).
  5. Gắn nút **Cài ứng dụng** gọn vào hộp thoại Đồng bộ & Cài đặt + nút nhỏ trên thanh trên cùng (chỉ hiện khi trình duyệt hỗ trợ cài 1 chạm; tự ẩn khi đã cài ở chế độ `standalone`).
- **Không làm:** Không hiện popup ép cài che màn hình; không thêm push notification.

## Phương án đã chọn
- **Phương án A (đã chọn):** `vite-plugin-pwa` (`autoUpdate` + Workbox precache) + nút cài gọn + hướng dẫn 2 bước cho iPhone.
- *Đã loại:* Phương án B (viết tay `sw.js` dễ kẹt cache hash Vite) và Phương án C (không có nút cài khiến người dùng phổ thông khó tìm).
