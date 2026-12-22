# Design token

Định nghĩa trong `apps/web/src/app/globals.css`. Chỉ dùng class sinh từ token: `bg-bg`, `bg-surface`, `bg-surface-muted`, `text-text`, `text-text-muted`, `border-border`, `border-border-strong`, `bg-primary`, `text-primary-fg`, `bg-primary-soft`, `text-danger`, `bg-danger-soft`, `text-warning`, `bg-warning-soft`, `text-success`, `bg-success-soft`, `text-accent`.

- Cấm hex và màu mặc định của Tailwind (`bg-blue-500`) trong `.tsx`. Màu cho thư viện ngoài (bản đồ) đọc từ biến CSS.
- Light mặc định, dark theo `prefers-color-scheme`; mọi cặp chữ/nền đạt tương phản AA.
- Cỡ chữ: `text-tiny`, `text-small`, `text-body`, `text-h3`, `text-h2`, `text-h1`.
- Vùng bấm tối thiểu 44 px (`min-h-11`, `size-11`). Hiệu ứng tôn trọng `prefers-reduced-motion`.
