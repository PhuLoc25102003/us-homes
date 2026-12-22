# Deploy

Gợi ý khởi đầu (đổi được): web trên Vercel, API trên Render hoặc Fly.io, Postgres + PostGIS trên Neon (hỗ trợ PostGIS) hoặc Supabase, Redis trên Upstash.

## Quy tắc

- Đặt vùng (region) API và database gần nhau và gần người dùng Mỹ (ví dụ `us-east`).
- Web và API cùng site (ví dụ `www.` và `api.` của một domain) để cookie phiên `SameSite=Lax` hoạt động; đặt `REFRESH_COOKIE_DOMAIN` và `CORS_ORIGINS`.
- `DATABASE_URL` dùng pooler, `DIRECT_URL` dùng cho migrate.
- Chạy `npm run prisma:deploy -w @homes/api` trước khi chuyển lưu lượng.
- `SITE_BROKERAGE_ID` là `id` của công ty môi giới đứng tên trang; để trống được khi database chỉ có một công ty. Sai thì form bán nhà báo lỗi 503.
- `SITE_URL` đúng domain thật (canonical, sitemap, hreflang dựa vào đây).
- `REVALIDATE_SECRET` (từ 32 ký tự) đặt giống nhau ở API và web; `WEB_REVALIDATE_URL` ở API là `https://<web>/api/revalidate`. Thiếu thì trang công khai chỉ cập nhật theo chu kỳ, tối đa 5 phút.
- `GEOCODER_URL` để mặc định (US Census); máy chủ API cần gọi được ra ngoài.

## Khoá Turnstile (chống bot)

Miễn phí. Trong [Cloudflare Turnstile](https://dash.cloudflare.com/?to=/:account/turnstile) tạo widget kiểu Managed, khai báo domain của web. Site key đặt vào `NEXT_PUBLIC_TURNSTILE_SITE_KEY` rồi build lại web; secret key đặt vào `TURNSTILE_SECRET` ở API. Đưa web lên trước API: chỉ API có khoá thì mọi form bị từ chối.

## Khoá đăng nhập Google và Apple

Đặt `API_PUBLIC_URL` là origin công khai của API. Origin đầu tiên trong `CORS_ORIGINS` là web mà người dùng được đưa về. Thiếu khoá của hãng nào thì nút hãng đó không hiện (web cập nhật sau tối đa 5 phút).

**Google** ([Google Cloud Console](https://console.cloud.google.com/auth/clients), miễn phí):

1. Tạo project, điền tên, logo, link quyền riêng tư và điều khoản ở phần Branding.
2. Tạo OAuth client loại Web application. Authorized redirect URI: `<API_PUBLIC_URL>/api/v1/auth/oauth/google/callback`.
3. Chép vào `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, rồi chuyển app sang Production.

**Apple** ([Apple Developer](https://developer.apple.com/account/resources), cần gói trả phí theo năm, chỉ chạy với HTTPS, không thử được ở localhost):

1. Tạo App ID có bật Sign in with Apple, rồi tạo Services ID: đó là `APPLE_CLIENT_ID`.
2. Trong Services ID khai báo domain của API và Return URL `<API_PUBLIC_URL>/api/v1/auth/oauth/apple/callback`.
3. Tạo Key cho Sign in with Apple, tải file `.p8` (chỉ tải được một lần). `APPLE_KEY_ID` là mã của key, `APPLE_TEAM_ID` là mã đội, `APPLE_PRIVATE_KEY` là nội dung file.
4. Muốn gửi mail tới người dùng ẩn email thì đăng ký địa chỉ gửi ở mục Sign in with Apple for Email Communication.
