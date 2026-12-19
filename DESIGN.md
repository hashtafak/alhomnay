---
name: "Âm Lịch Hôm Nay"
description: "Lịch âm Việt Nam (UTC+7) & Nhắc ngày giỗ theo tinh thần Tờ Lịch Giấy Hiện Đại."
colors:
  do-son: "#B83B2A"
  do-son-deep: "#9F3122"
  do-son-soft: "#FDF1EF"
  do-son-border: "#F2C9C3"
  vang-nen: "#B87314"
  vang-nen-text: "#8F560A"
  vang-nen-soft: "#FEF6E7"
  vang-nen-border: "#F4D8A8"
  xanh-ngoc: "#227A4B"
  xanh-ngoc-soft: "#EEF8F2"
  giay-do: "#FAF8F5"
  giay-trang: "#FFFFFF"
  giay-tram: "#F4F0EA"
  vien-giay: "#E8E2D9"
  vien-dam: "#D6CEC2"
  muc-than: "#1E242B"
  muc-mo: "#555F69"
typography:
  brand:
    fontFamily: "\"Be Vietnam Pro\", \"Inter\", system-ui, -apple-system, BlinkMacSystemFont, \"Segoe UI\", Roboto, sans-serif"
    fontSize: "1.4rem"
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: "-0.02em"
    fontFeature: "tnum"
  month-title:
    fontFamily: "\"Be Vietnam Pro\", \"Inter\", system-ui, -apple-system, BlinkMacSystemFont, \"Segoe UI\", Roboto, sans-serif"
    fontSize: "1.2rem"
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: "0em"
    fontFeature: "tnum"
  card-title:
    fontFamily: "\"Be Vietnam Pro\", \"Inter\", system-ui, -apple-system, BlinkMacSystemFont, \"Segoe UI\", Roboto, sans-serif"
    fontSize: "1.05rem"
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: "-0.01em"
    fontFeature: "tnum"
  body:
    fontFamily: "\"Be Vietnam Pro\", \"Inter\", system-ui, -apple-system, BlinkMacSystemFont, \"Segoe UI\", Roboto, sans-serif"
    fontSize: "0.9rem"
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: "0em"
    fontFeature: "tnum"
  label:
    fontFamily: "\"Be Vietnam Pro\", \"Inter\", system-ui, -apple-system, BlinkMacSystemFont, \"Segoe UI\", Roboto, sans-serif"
    fontSize: "0.82rem"
    fontWeight: 600
    lineHeight: 1.4
    letterSpacing: "0em"
    fontFeature: "tnum"
  caption:
    fontFamily: "\"Be Vietnam Pro\", \"Inter\", system-ui, -apple-system, BlinkMacSystemFont, \"Segoe UI\", Roboto, sans-serif"
    fontSize: "0.76rem"
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: "0.03em"
    fontFeature: "tnum"
  mono:
    fontFamily: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace"
    fontSize: "0.78rem"
    fontWeight: 400
    lineHeight: 1.4
    letterSpacing: "0em"
rounded:
  card: "14px"
  cell: "10px"
  control: "9px"
  badge: "7px"
  pill: "999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "14px"
  lg: "16px"
  xl: "20px"
components:
  button-primary:
    backgroundColor: "{colors.do-son}"
    textColor: "{colors.giay-trang}"
    typography: "{typography.label}"
    rounded: "{rounded.control}"
    padding: "7px 12px"
  button-primary-hover:
    backgroundColor: "{colors.do-son-deep}"
    textColor: "{colors.giay-trang}"
  button-secondary:
    backgroundColor: "{colors.giay-trang}"
    textColor: "{colors.muc-than}"
    typography: "{typography.label}"
    rounded: "{rounded.control}"
    padding: "7px 12px"
  button-secondary-hover:
    backgroundColor: "{colors.giay-tram}"
  card:
    backgroundColor: "{colors.giay-trang}"
    textColor: "{colors.muc-than}"
    rounded: "{rounded.card}"
    padding: "16px 18px"
  input:
    backgroundColor: "{colors.giay-trang}"
    textColor: "{colors.muc-than}"
    typography: "{typography.body}"
    rounded: "{rounded.control}"
    padding: "8px 10px"
  lunar-badge:
    backgroundColor: "{colors.do-son-soft}"
    textColor: "{colors.do-son}"
    typography: "{typography.label}"
    rounded: "{rounded.badge}"
    padding: "4px 8px"
  gio-pill:
    backgroundColor: "{colors.do-son-soft}"
    textColor: "{colors.do-son}"
    typography: "{typography.caption}"
    rounded: "{rounded.pill}"
    padding: "1px 6px"
  edge-badge:
    backgroundColor: "{colors.vang-nen-soft}"
    textColor: "{colors.vang-nen-text}"
    typography: "{typography.caption}"
    rounded: "{rounded.badge}"
    padding: "2px 7px"
  calendar-cell:
    backgroundColor: "{colors.giay-trang}"
    textColor: "{colors.muc-than}"
    rounded: "{rounded.cell}"
    padding: "7px 8px"
  calendar-cell-today:
    backgroundColor: "{colors.vang-nen-soft}"
    textColor: "{colors.muc-than}"
    rounded: "{rounded.cell}"
    padding: "7px 8px"
---

# Design System: Âm Lịch Hôm Nay

## Overview

**Creative North Star: "Tờ Lịch Giấy Hiện Đại"**

Hệ thống giao diện của Âm Lịch Hôm Nay kết hợp cảm giác ấm áp, trang nhã của tờ lịch giấy Việt Nam với sự gọn sạch, chính xác của một công cụ tra cứu hằng ngày. Thay vì sao chép nguyên xi hình thức lịch bloc truyền thống, mọi bề mặt được giản lược thành các lớp giấy sáng nhẹ trên nền ấm, giúp người dùng ở nhiều độ tuổi đọc ngày dương, ngày âm và ngày giỗ chỉ trong một cái nhìn.

Mỗi quyết định thị giác đều ưu tiên tính dễ đọc và sự điềm tĩnh: bảng chữ số thẳng hàng (`tabular-nums`), phân cấp tương phản rõ ràng giữa ngày thường với ngày mùng 1, ngày rằm, Chủ nhật hay ngày giỗ. Hệ thống chủ động tránh xa màu neon chói gắt, dải màu gradient lòe loẹt, hoa văn rồng phượng rườm rà và bố cục dày đặc kiểu cổng thông tin quảng cáo.

**Key Characteristics:**
- Bề mặt giấy ấm (`#FAF8F5`) kết hợp thẻ trắng tinh (`#FFFFFF`) và giấy trầm (`#F4F0EA`) tạo phân tầng dịu mắt.
- Điểm nhấn tiết chế với Đỏ Son (`#B83B2A`) cho hành động chính, Chủ nhật, Mùng 1 / Rằm và ngày giỗ.
- Vàng Nến (`#B87314`) đánh dấu ngày hôm nay và các cảnh báo tháng thiếu / năm âm lệch.
- Đường viền mảnh (`1px solid`) đi trước bóng đổ, giữ bố cục sắc nét trên cả desktop lẫn điện thoại.

## Colors

Bảng màu tiết chế lấy cảm hứng từ giấy dó, mực than và con dấu son trên lịch Việt, chỉ dùng đúng một màu nhấn chính và hai màu trạng thái bổ trợ.

### Primary
- **Đỏ Son** (`#B83B2A`): Màu nhấn chủ đạo cho nút hành động chính, chữ ngày Chủ nhật, ngày Mùng 1 / Rằm âm lịch, huy hiệu ngày giỗ và viền ô đang chọn.
- **Đỏ Son Đậm** (`#9F3122`): Trạng thái hover của nút chính (`button-primary-hover`).
- **Đỏ Son Dịu** (`#FDF1EF`) & **Viền Đỏ Son** (`#F2C9C3`): Nền và viền cho nhãn ngày giỗ (`lunar-badge`, `gio-pill`) và thông báo lỗi.

### Secondary
- **Vàng Nến** (`#B87314`) & **Vàng Nến Chữ** (`#8F560A`): Đánh dấu ngày hôm nay trên lưới lịch, trạng thái thay đổi chưa lưu, và nhãn lưu ý tháng thiếu / năm âm lịch (`edge-badge`, đạt chuẩn tương phản ≥ 5.4:1 trên `#FEF6E7`).
- **Vàng Nến Dịu** (`#FEF6E7`) & **Viền Vàng Nến** (`#F4D8A8`): Nền và viền cho ô ngày hôm nay và khung thông báo hướng dẫn trong hộp thoại.

### Tertiary
- **Xanh Ngọc** (`#227A4B`) & **Xanh Ngọc Dịu** (`#EEF8F2`): Chỉ báo trạng thái dữ liệu đã đồng bộ (`status-dot`).

### Neutral
- **Giấy Dó** (`#FAF8F5`): Màu nền tổng thể của ứng dụng và ô ngày thuộc tháng liền kề.
- **Giấy Trắng** (`#FFFFFF`): Bề mặt thẻ nội dung, ô lịch tháng hiện tại, ô nhập liệu và hộp thoại.
- **Giấy Trầm** (`#F4F0EA`): Thanh tóm tắt ngày đang chọn, đầu bảng xem trước, hộp hướng dẫn Apps Script và thẻ đồng bộ trên mobile.
- **Viền Giấy** (`#E8E2D9`) & **Viền Đậm** (`#D6CEC2`): Phân tách các thẻ, ô lịch (`1px`), và đường viền ô nhập liệu/nút phụ.
- **Mực Than** (`#1E242B`) & **Mực Mờ** (`#555F69`): Màu chữ chính có độ tương phản cao và chữ phụ chú, phụ đề (≥ 5.5:1 trên Giấy Trầm).

### Named Rules
**The Đỏ Son Discipline Rule.** Đỏ Son (`#B83B2A`) chỉ dành cho hành động chính, dấu mốc âm lịch đặc biệt (Mùng 1, Rằm), Chủ nhật và ngày giỗ; không dùng làm màu nền mảng lớn để giữ sự trang nhã của tờ lịch.

**The Warm Paper Ground Rule.** Nền ứng dụng luôn giữ tông Giấy Dó (`#FAF8F5`) và bề mặt phụ dùng Giấy Trầm (`#F4F0EA`) thay vì xám lạnh, bảo đảm cảm giác ấm áp như giấy thật mà vẫn sạch sẽ.

## Typography

**Display / Body / Label-Mono Fonts:** `"Be Vietnam Pro", "Inter", system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif` cho toàn bộ giao diện tiếng Việt có dấu, kết hợp `ui-monospace, SFMono-Regular, Menlo, Consolas, monospace` cho đoạn mã cấu hình và chuỗi Base64. Toàn bộ giao diện bật `font-variant-numeric: tabular-nums` để cột ngày dương, ngày âm và bảng xem trước luôn thẳng hàng.

### Hierarchy
- **Brand** (700, `1.4rem`, line-height `1.3`, tracking `-0.02em`): Tiêu đề ứng dụng ở thanh trên cùng (`1.12rem` trên mobile).
- **Month Title** (700, `1.2rem`, line-height `1.3`, tracking `0em`): Tên tháng dương lịch trên đầu lịch (`1.05rem` trên mobile).
- **Card Title** (700, `1.05rem`, line-height `1.35`, tracking `-0.01em`): Tiêu đề các thẻ chức năng và hộp thoại.
- **Body** (400, `0.9rem`, line-height `1.5`, tracking `0em`): Nội dung danh sách ngày giỗ, bảng xem trước và văn bản hướng dẫn.
- **Label** (600, `0.82rem`, line-height `1.4`, tracking `0em`): Nhãn nút bấm, trường nhập liệu và trạng thái đồng bộ.
- **Caption** (600, `0.76rem`, line-height `1.3`, tracking `0.03em`): Chữ in hoa đầu cột thứ, nhãn ngày âm và badge phụ.
- **Mono** (400, `0.78rem`, line-height `1.4`, tracking `0em`): Hiển thị `appsscript.json`, `Code.gs` và ô nhập/xuất Base64.

## Layout

Ứng dụng đặt trong khung tối đa `1200px`, căn giữa với đệm `20px 20px 40px` trên desktop. Bố cục chính dùng CSS Grid 2 cột `minmax(0, 1.45fr) minmax(320px, 1fr)` với khoảng cách `20px`: cột trái là lưới lịch tháng, cột phải xếp chồng 2 thẻ (`Danh sách Ngày Giỗ` và `Xuất .ics`).

- **Breakpoint `<= 960px`:** Chuyển lưới 2 cột thành 1 cột dọc (`1fr`).
- **Breakpoint `<= 768px` (Dedicated Mobile UI):** Thu gọn thanh trên cùng, ẩn các bảng rườm rà và chuyển sang thanh điều hướng 3 tab cố định dưới đáy (`Lịch`, `Ngày giỗ`, `Xuất .ics`) với vùng đệm an toàn `env(safe-area-inset-bottom, 0px)`. Các nút chạm và ô nhập liệu trên mobile bảo đảm chiều cao tối thiểu `44px`.

## Elevation & Depth

Chiều sâu được tạo bằng xếp lớp giấy nhẹ: ưu tiên đường viền mảnh `1px solid #E8E2D9` kết hợp bóng đổ rất dịu để tách thẻ khỏi nền Giấy Dó mà không tạo cảm giác nặng nề.

**Shadow Vocabulary:**
- **Ambient Card (`--shadow-sm`):** `0 1px 2px rgba(30, 36, 43, 0.04), 0 4px 12px rgba(30, 36, 43, 0.03)` — dùng cho `.card` và `.sync-bar`.
- **Toast Float:** `0 8px 24px rgba(0, 0, 0, 0.16)` — dùng cho thông báo nhanh `.toast` góc dưới phải.
- **Dialog Modal:** `0 20px 50px rgba(30, 36, 43, 0.25)` kèm `backdrop-filter: blur(2px)` — dùng cho hộp thoại `.drive-dialog`.
- **Focus & Selection Ring:** `0 0 0 2px rgba(184, 59, 42, 0.14)` cho ô nhập liệu focus và `0 0 0 2px rgba(184, 59, 42, 0.18)` cho ô lịch đang chọn.

**The Hairline Before Shadow Rule.** Mọi khối thẻ, ô lịch và thanh công cụ đều phải phân tách bằng viền `1px` trước khi dùng bóng đổ; tuyệt đối không dùng bóng đổ dày hoặc phát sáng neon.

## Shapes

Ngôn ngữ hình khối bo tròn mềm vừa phải, nhất quán theo cấp độ chứa:
- **Thẻ & Hộp thoại (`14px`):** Bo góc lớn cho `.card` và `.drive-dialog`.
- **Ô Lịch (`10px`):** Bo góc trung bình cho `.cal-cell` trong lưới 7 cột.
- **Điều khiển & Ô nhập (`9px`):** Bo góc gọn cho `.btn`, `.input`, `.select`, `.selected-bar` và `.memorial-item`.
- **Nhãn âm lịch (`7px` / `6px`):** Bo góc nhỏ cho `.lunar-badge` và `.edge-badge`.
- **Viên giỗ (`999px`):** Bo tròn hoàn toàn cho `.gio-pill` và chấm trạng thái (`50%`).

## Components

- **Buttons (`.btn`, `.btn-primary`, `.btn-sm`, `.btn-icon`):** Thiết kế gọn, chữ đậm vừa (`600`), bo `9px`, đệm `7px 12px` (`5px 10px` cho `.btn-sm`). Nút chính dùng nền Đỏ Son (`#B83B2A`), hover chuyển Đỏ Son Đậm (`#9F3122`); nút phụ nền trắng viền `#D6CEC2`, hover sang Giấy Trầm (`#F4F0EA`); trạng thái `:active` nhấn xuống `1px`, `:disabled` giảm độ mờ `0.5`.
- **Cards (`.card`):** Khối chứa nội dung chính với nền `#FFFFFF`, viền `1px solid #E8E2D9`, bo `14px`, bóng `--shadow-sm`. Đầu thẻ đệm `16px 18px 12px` có gạch ngăn dưới; thân thẻ đệm `16px 18px`.
- **Calendar Day Cell (`.cal-cell`) — Signature Component:** Ô vuông chữ nhật tối thiểu `76px` trên desktop (`52px` trên mobile), bo `10px`, xếp dọc 2 đầu: góc trên trái là ngày dương đậm (`1.05rem`), góc dưới phải là ngày âm (`0.76rem`) kèm `.gio-pill` (hoặc chấm đỏ `.gio-mobile-dot` trên mobile). Ngày khác tháng giảm `opacity: 0.55`, ngày Chủ nhật tô Đỏ Son, hôm nay tô nền Vàng Nến Dịu viền `#B87314`, ngày đang chọn viền Đỏ Son kèm vòng sáng `2px`.
- **Memorial List & Badges (`.memorial-item`, `.lunar-badge`, `.edge-badge`):** Mỗi dòng ngày giỗ đặt trên nền `#FCFBF9` viền `1px`, đầu dòng gắn `.lunar-badge` (Đỏ Son Dịu) và tên ngày giỗ cắt gọn bằng ellipsis. Nhãn cảnh báo tháng thiếu / năm lệch dùng `.edge-badge` (Vàng Nến Dịu).
- **Inputs & Forms (`.input`, `.select`, `.base64-textarea`):** Nền `#FFFFFF`, viền `1px solid #D6CEC2`, bo `9px`, đệm `8px 10px`; khi focus đổi viền sang Đỏ Son kèm vòng `rgba(184, 59, 42, 0.14)`.
- **Sync & Settings Dialog (`.drive-dialog`):** Hộp thoại rộng tối đa `560px`, chia rõ 2 phần bằng đường kẻ `1px` (Cấu hình Google Drive có cảnh báo `.dialog-alert` lỗi/thông tin, và Xuất/Nhập Base64 với ô monospace) kèm phần hướng dẫn Apps Script đóng/mở gọn.
- **Bottom Navigation & Toast (`.bottom-nav`, `.toast`):** Thanh 3 tab cố định dưới đáy trên mobile (`<= 768px`) đánh dấu tab hiện tại bằng Đỏ Son; thông báo `.toast` nền Mực Than `#1E242B` chữ trắng, hỗ trợ nút hoàn tác.

## Do's and Don'ts

### Do:
- **Do** giữ nền tổng thể Giấy Dó (`#FAF8F5`), thẻ Giấy Trắng (`#FFFFFF`) và bề mặt phụ Giấy Trầm (`#F4F0EA`) để duy trì cảm giác tờ lịch giấy ấm áp.
- **Do** bật `font-variant-numeric: tabular-nums` cho mọi vùng hiển thị ngày tháng và bảng xem trước.
- **Do** dùng Đỏ Son (`#B83B2A`) cho hành động chính, Chủ nhật, Mùng 1 / Rằm và ngày giỗ; dùng Vàng Nến (`#B87314`) cho hôm nay và cảnh báo tháng thiếu.
- **Do** bảo đảm vùng chạm tối thiểu `44px` cho nút, ô nhập và điều khiển lịch trên màn hình `<= 768px`.

### Don't:
- **Don't** dùng màu neon chói, dải màu gradient lòe loẹt hoặc bóng đổ dày nặng trái với `--shadow-sm`.
- **Don't** thêm hoa văn rồng phượng, khung viền cổ truyền rườm rà hay nhồi nhét quảng cáo làm mất sự gọn sạch của công cụ tra cứu.
- **Don't** thêm màu nhấn mới ngoài Đỏ Son (`#B83B2A`), Vàng Nến (`#B87314`) và Xanh Ngọc (`#227A4B`) nếu không có nhu cầu trạng thái rõ ràng.
