# Design token

Định nghĩa trong `apps/web/src/app/globals.css`. Chỉ dùng class sinh từ token: `bg-bg`, `bg-surface`, `bg-surface-muted`, `text-text`, `text-text-muted`, `border-border`, `border-border-strong`, `bg-primary`, `text-primary-fg`, `bg-primary-soft`, `text-danger`, `bg-danger-soft`, `text-warning`, `bg-warning-soft`, `text-success`, `bg-success-soft`, `bg-highlight`, `text-highlight-fg`, `text-brand-muted`, `border-brand-border`. Giá trị từng màu: bảng trong `docs/10-design-direction.md`.

- Cấm hex và màu mặc định của Tailwind (`bg-blue-500`) trong `.tsx`. Màu cho thư viện ngoài (bản đồ) đọc từ biến CSS.
- Light mặc định, dark theo `prefers-color-scheme`; mọi cặp chữ/nền đạt tương phản AA.
- Mảng tối thương hiệu (header, footer, tìm nhà, khu vực) dùng `on-brand`: đặt nền, màu chữ và đổi viền focus sang `highlight`, vì viền xanh không thấy được trên nền này. Nút trên đó dùng `variant="highlight"` hoặc `variant="onBrand"`.
- `highlight` chỉ dùng trên nền tối, không làm màu chữ trên nền sáng.
- Phần tràn viền dùng `gutter` cho lề (64px ở 1440px). Trang mở đầu bằng phần tràn viền đặt `data-full-bleed` ở phần đó: `main` bỏ khung giữa, header nằm đè lên ảnh.
- Font: `font-sans` (Schibsted Grotesk, mặc định) và `font-display font-light` (Newsreader) cho tiêu đề lớn. Nạp ở `lib/fonts.ts`.
- Cỡ chữ: `text-tiny`, `text-small`, `text-body`, `text-h3`, `text-h2`, `text-h1`; trang chủ thêm `text-hero`, `text-section`, `text-city`, `text-price`. Thêm cỡ mới thì khai báo cả trong `lib/utils.ts`.
- Vùng bấm tối thiểu 44 px (`min-h-11`, `size-11`). Hiệu ứng tôn trọng `prefers-reduced-motion`.
