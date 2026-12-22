# Deploy

Gợi ý khởi đầu (đổi được): web trên Vercel, API trên Render hoặc Fly.io, Postgres + PostGIS trên Neon (hỗ trợ PostGIS) hoặc Supabase, Redis trên Upstash.

## Quy tắc

- Đặt vùng (region) API và database gần nhau và gần người dùng Mỹ (ví dụ `us-east`).
- Web và API cùng site (ví dụ `www.` và `api.` của một domain) để cookie phiên `SameSite=Lax` hoạt động; đặt `REFRESH_COOKIE_DOMAIN` và `CORS_ORIGINS`.
- `DATABASE_URL` dùng pooler, `DIRECT_URL` dùng cho migrate.
- Chạy `npm run prisma:deploy -w @homes/api` trước khi chuyển lưu lượng.
- `SITE_BROKERAGE_ID` là `id` của công ty môi giới đứng tên trang; để trống được khi database chỉ có một công ty. Sai thì form bán nhà báo lỗi 503.
- `SITE_URL` đúng domain thật (canonical, sitemap, hreflang dựa vào đây).
- Sau khi ghi/đổi listing gọi `revalidateTag('listings')` (chưa nối webhook, xem tiến độ).
