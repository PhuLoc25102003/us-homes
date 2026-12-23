# Design token

Định nghĩa trong `apps/web/src/app/globals.css`. Chỉ dùng class sinh từ token: `bg-bg`, `bg-surface`, `bg-surface-muted`, `text-text`, `text-text-muted`, `border-border`, `border-border-strong`, `bg-primary`, `text-primary-fg`, `bg-primary-soft`, `text-danger`, `bg-danger-soft`, `text-warning`, `bg-warning-soft`, `text-success`, `bg-success-soft`, `bg-highlight`, `text-highlight-fg`, `text-brand-muted`, `border-brand-border`. Giá trị từng màu: bảng trong `docs/10-design-direction.md`.

- `google-*`, `apple-*`: chỉ dùng qua `Button variant="google"` và `variant="apple"`, màu do hãng quy định, cùng kiểu viền mảnh để các nút đăng nhập đồng bộ ([Google](https://developers.google.com/identity/branding-guidelines), [Apple](https://developer.apple.com/design/human-interface-guidelines/sign-in-with-apple)).
- Trang và hộp đăng nhập: nút `size="lg"`, ô nhập `shape="pill"` (cùng cao 52 px), khung hộp `rounded-2xl`.
- Nút cần màu khác thì thêm `variant` trong `button.tsx` (đủ màu nền, chữ và lúc rê chuột), không ghi đè `bg-*` bằng `className`: màu lúc rê chuột của kiểu cũ sẽ còn lại.
- Danh sách chọn luôn dùng `Select` trong `components/ui/select.tsx`: `shape="field"` trong form, `shape="pill"` cạnh danh sách. Không dùng `<select>` của trình duyệt. Mọi bảng mở ra từ nút dùng chung khung `PANEL`.
- Header dính ở trên (`z-30`; hộp thoại `z-40`, bảng chọn `z-20`). Trên ảnh tràn viền thì trong suốt rồi đặc dần khi cuộn (`header-over-photo`).
- Cấm hex và màu mặc định của Tailwind (`bg-blue-500`) trong `.tsx`. Màu cho thư viện ngoài (bản đồ) đọc từ biến CSS.
- Mỗi token ghi cả hai màu bằng `light-dark(sáng, tối)`. Ai cũng thấy sáng trước, kể cả khi máy để tối; nút trên header đặt `data-theme="dark"` trên `<html>` và nhớ trong `localStorage` (`lib/theme.ts`). Class `dark:` chỉ dùng khi token không đủ, như đổi icon hoặc ảnh. Nhớ kiểm cả hai chế độ; mọi cặp chữ/nền đạt tương phản AA.
- Mảng tối thương hiệu (header, footer, tìm nhà, khu vực) dùng `on-brand`: đặt nền, màu chữ và đổi viền focus sang `highlight`, vì viền xanh không thấy được trên nền này. Nút trên đó dùng `variant="highlight"` hoặc `variant="onBrand"`.
- `chart-1`, `chart-2`: chỉ cho cột và chú thích của biểu đồ, luôn theo thứ tự này. Chữ trong biểu đồ vẫn dùng `text`, `text-muted`. Cặp màu đã kiểm với người mù màu ở cả hai chế độ.
- `highlight` chỉ dùng trên nền tối, không làm màu chữ trên nền sáng.
- Phần tràn viền dùng `gutter` cho lề (64px ở 1440px). Trang mở đầu bằng phần tràn viền đặt `data-full-bleed` ở phần đó: `main` bỏ khung giữa, header nằm đè lên ảnh. Muốn giữ header nền tối thì đặt `data-full-bleed="below-header"`.
- Font: `font-sans` (Schibsted Grotesk, mặc định) và `font-display font-light` (Newsreader) cho tiêu đề lớn. Nạp ở `lib/fonts.ts`. Tiếng Việt thay Schibsted bằng Hanken Grotesk vì Schibsted thiếu dấu; tiếng Trung, Hàn, Ả Rập dùng font của máy.
- Tiếng Ả Rập đọc từ phải sang trái (`<html dir="rtl">`). Khoảng cách và vị trí dùng class theo chiều đọc: `ms`, `me`, `ps`, `pe`, `start`, `end`, `text-start`, `border-s`. Không dùng `ml`, `pr`, `left`, `text-right`. Số điện thoại bọc `<span dir="ltr">`, thư viện vẽ hay kéo thả nhận `dir` riêng.
- Cỡ chữ: `text-tiny`, `text-small`, `text-body`, `text-h3`, `text-h2`, `text-h1`; trang chủ thêm `text-hero`, `text-section`, `text-city`, `text-price`. Thêm cỡ mới thì khai báo cả trong `lib/utils.ts`.
- Vùng bấm tối thiểu 44 px (`min-h-11`, `size-11`). Hiệu ứng tôn trọng `prefers-reduced-motion`.
- Chuyển động có sẵn trong `globals.css`: `rise-in` (tiêu đề đầu trang), `sunrise` (mặt trời trang chủ), `unveil` (ảnh lớn theo tay cuộn), `pop` (vừa lưu nhà), `menu-panel` và `menu-row` (menu điện thoại mở xuống từ header). Sang trang dùng `ViewTransition` của React: `app/[locale]/template.tsx` cho cả trang, `HomePhotoTransition` cho ảnh nhà (mỗi nhà một ảnh trên một trang). Khi nào dùng: `docs/10-design-direction.md`.
