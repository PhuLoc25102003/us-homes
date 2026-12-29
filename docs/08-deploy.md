# Deploy

Gợi ý khởi đầu (đổi được): web trên Vercel, API trên Render hoặc Fly.io, Postgres + PostGIS trên Neon (hỗ trợ PostGIS) hoặc Supabase, Redis trên Upstash.

## Quy tắc

- Đặt vùng (region) API và database gần nhau và gần người dùng Mỹ (ví dụ `us-east`).
- Web và API cùng site (ví dụ `www.` và `api.` của một domain) để cookie phiên `SameSite=Lax` hoạt động; đặt `SESSION_COOKIE_DOMAIN` và `CORS_ORIGINS`.
- `DATABASE_URL` dùng pooler, `DIRECT_URL` dùng cho migrate.
- Chạy `npm run prisma:deploy -w @homes/api` trước khi chuyển lưu lượng.
- `AUTH_SECRET` (từ 32 ký tự) ký cookie phiên, thay cho `JWT_*`. Giá trị này còn mã hoá khoá xác thực hai lớp: đổi thì mọi người phải đăng nhập lại và ai đã bật hai lớp sẽ không nhập mã được nữa, nên chỉ đổi khi bị lộ.
- Không đặt `STAFF_MFA_REQUIRED` ở production (mặc định là bắt buộc). Nhân viên phải bật xác thực hai lớp ở lần đăng nhập đầu sau khi deploy.
- Passkey gắn với tên miền của origin **đầu tiên** trong `CORS_ORIGINS`. Chốt tên miền trước khi mở cho người dùng: đổi tên miền, kể cả thêm hay bỏ `www`, thì mọi passkey cũ hết dùng được và người dùng phải thêm lại.
- `SMTP_URL` và `MAIL_FROM` bắt buộc ở production: thiếu thì API không khởi động.
- `SITE_BROKERAGE_ID` là `id` của công ty môi giới đứng tên trang; để trống được khi database chỉ có một công ty. Sai thì form bán nhà báo lỗi 503.
- `SITE_URL` đúng domain thật (canonical, sitemap, hreflang dựa vào đây).
- `REVALIDATE_SECRET` (từ 32 ký tự) đặt giống nhau ở API và web; `WEB_REVALIDATE_URL` ở API là `https://<web>/api/revalidate`. Thiếu thì trang công khai chỉ cập nhật theo chu kỳ, tối đa 5 phút.
- `GEOCODER_URL` và `BOUNDARY_URL` để mặc định (US Census); máy chủ API cần gọi được ra ngoài.

## Bản demo miễn phí

Để khách xem online trước khi chốt, không cần tên miền: API và database trên Render, web trên Vercel, dữ liệu mẫu. Không dùng cho production.

Địa chỉ `vercel.app` và `onrender.com` là hai trang khác nhau nên cookie phiên không đi qua được. Vì vậy web khai báo API nằm ở chính địa chỉ của web, và `next.config.ts` chuyển tiếp `/api/v1` sang Render (`lib/api-rewrite.ts`). Chỉ chuyển tiếp khi `NEXT_PUBLIC_API_URL` trùng origin với `SITE_URL` và có `API_INTERNAL_URL`.

1. Render: New, Blueprint, chọn repo. `render.yaml` tạo database, API, khoá phiên và nạp dữ liệu mẫu (`prisma:seed:more`, cùng bộ nhà với máy local; chỉ thêm, không xoá). Các ô được hỏi: `CORS_ORIGINS` và `API_PUBLIC_URL` đều là địa chỉ web sẽ dùng, như `https://<tên>.vercel.app`, không có `/` ở cuối; `SMTP_URL` và `MAIL_FROM` xem mục "Gửi mail", chưa có thì nhập `smtp://localhost:1025` và `Homes <no-reply@localhost>` (API chạy nhưng không mail nào tới nơi).
2. Vercel: Root Directory `apps/web`, đặt `SITE_URL` và `NEXT_PUBLIC_API_URL` là địa chỉ web đó, `API_INTERNAL_URL` là địa chỉ `onrender.com` của API. Deploy sau khi API đã chạy.
3. Địa chỉ web khác với dự tính thì sửa cả hai nơi rồi deploy lại.

Rewrite không chở được WebSocket, nên trình duyệt mở đường báo tin mới thẳng tới `API_INTERNAL_URL`; `next.config.ts` tự điền, không cần thêm biến. Nơi khác muốn đổi địa chỉ này thì đặt `NEXT_PUBLIC_LIVE_URL`. Proxy đứng trước API phải cho WebSocket đi qua ở `/api/v1/live`.

Giới hạn: API ngủ sau 15 phút không có ai dùng và mất khoảng một phút để dậy; database miễn phí hết hạn sau 30 ngày; chưa đặt `SMTP_URL` thật thì không mail nào tới nơi, khách chỉ vào được bằng Google hoặc tài khoản mẫu trong `apps/api/prisma/seed.ts`; không tải ảnh lên được. Demo tắt xác thực hai lớp cho nhân viên, nên không nhập dữ liệu thật của khách.

Mật khẩu của tài khoản mẫu là `SEED_PASSWORD`, Render tự sinh, xem ở Environment của API. Bản demo tạo trước khi có biến này thì lần deploy kế tiếp đổi mật khẩu cũ, xoá passkey và phiên của các tài khoản mẫu. Đổi mật khẩu thì sửa biến rồi deploy lại.

`TRUSTED_PROXIES=2` là Vercel rồi Render, chưa đo trên Render thật. Để kiểm: đăng nhập demo từ máy của bạn, đổi một cài đặt có ghi nhật ký, rồi so cột `ip` của dòng mới nhất trong bảng `AuditLog` với IP công khai của bạn. Khác nhau thì tăng dần con số. Đặt cao hơn số tầng thật thì khách tự khai được IP, nên dừng ở số nhỏ nhất cho kết quả đúng.

## Gửi mail (Resend)

1. Tạo tài khoản ở [Resend](https://resend.com), thêm tên miền và đặt các bản ghi DNS họ đưa (SPF, DKIM).
2. Tạo API key chỉ có quyền gửi.
3. Đặt `SMTP_URL=smtps://resend:<API key>@smtp.resend.com:2465` và `MAIL_FROM=Homes <no-reply@<tên miền>>`. Phải dùng cổng 2465: Render Free chặn 25, 465 và 587. Sửa ở API (Render, Environment), không phải ở Vercel. Chưa có tên miền thì `MAIL_FROM=Homes <onboarding@resend.dev>`, nhưng Resend chỉ cho gửi tới đúng email của tài khoản Resend.

4. Đặt `MAIL_POSTAL_ADDRESS` là tên và địa chỉ bưu điện của công ty để bật email báo nhà mới và giảm giá. Để trống thì tính năng tắt và web không hiện nút.

Email báo nhà mới và giảm giá do chính API gửi, mỗi giờ một lượt từ 15 tới 22 giờ UTC. API phải đang chạy vào lúc đó: gói miễn phí tự ngủ khi không có người dùng (như Render Free) sẽ bỏ lỡ. Đổi `AUTH_SECRET` thì link huỷ nhận trong mail cũ hết dùng được.

Đổi nhà cung cấp thì chỉ đổi `SMTP_URL` và `MAIL_FROM`. Ở máy local, mail vào Mailpit: http://localhost:8025.

## Kho ảnh (Cloudflare R2)

Có kho thì agent mới tải được ảnh; thiếu một biến thì nút tải ảnh không hiện. Mỗi môi trường **một bucket riêng**: việc dọn file mỗi ngày xoá mọi ảnh trong thư mục `photos/` mà database của môi trường đó không biết.

1. Trong [Cloudflare R2](https://dash.cloudflare.com/?to=/:account/r2) tạo bucket, gắn tên miền riêng (Custom Domain) để có CDN. Tên miền `r2.dev` bị giới hạn tốc độ, chỉ dùng để thử.
2. Tạo API token quyền Object Read & Write, chỉ cho bucket đó.
3. Ở API đặt `STORAGE_ENDPOINT=https://<account id>.r2.cloudflarestorage.com`, `STORAGE_BUCKET`, `STORAGE_ACCESS_KEY_ID`, `STORAGE_SECRET_ACCESS_KEY` và `STORAGE_PUBLIC_URL=https://<tên miền ảnh>`.
4. Ở web đặt cùng `STORAGE_PUBLIC_URL` rồi build lại: `next/image` chỉ nhận ảnh từ tên miền đã khai báo.

Dùng AWS S3 thì đặt thêm `STORAGE_REGION`. Máy chủ có ổ đĩa giữ lâu dài thì có thể dùng `STORAGE_LOCAL_DIR` thay cho kho S3.

## Theo dõi lỗi (Sentry)

1. Trong [Sentry](https://sentry.io) tạo hai project: Next.js cho web, NestJS cho API. Chọn vùng dữ liệu US khi tạo tổ chức.
2. API: đặt `SENTRY_DSN`. Web: đặt `NEXT_PUBLIC_SENTRY_DSN` rồi build lại.
3. Để đọc được lỗi của web: tạo Organization Token, đặt `SENTRY_AUTH_TOKEN`, `SENTRY_ORG`, `SENTRY_PROJECT` ở nơi build web. Source map được tải lên rồi xoá khỏi bản build. API không cần bước này vì `npm start` chạy với `--enable-source-maps`.
4. Mặc định ghi trace 10% request. Đổi bằng `SENTRY_TRACES_SAMPLE_RATE` (API) và `NEXT_PUBLIC_SENTRY_TRACES_SAMPLE_RATE` (web, phải build lại).

Người dùng báo lỗi kèm mã request thì tìm trong Sentry bằng `requestId:<mã>`.

## Cờ tính năng

Khai báo ở `packages/shared/src/lib/feature-flags.ts`, mặc định tắt. Bật bằng `FEATURE_FLAGS=ten1,ten2` ở API rồi khởi động lại API; web nhận trong khoảng một phút, tối đa vài phút nếu CDN đang giữ bản cũ. Cờ đã sẵn sàng để bật: `compareHomes` (so sánh nhà đã lưu). `mlsImport` chỉ bật khi có hợp đồng, xem mục "Nhập nhà từ MLS". Tên lạ thì API không khởi động, nên trước khi deploy bản đã xoá một cờ, hãy bỏ tên cờ đó khỏi biến.

## Nhập nhà từ MLS

Chỉ bật khi đã có hợp đồng IDX. Cần khách cho biết: tên MLS, tư cách thành viên của công ty, khoá API, và quy định hiển thị (câu miễn trừ, logo, nhịp cập nhật, có được lưu ảnh và gửi email hay không).

1. API: đặt `MLS_SOURCE` (tên MLS, hiện ở trang nhà; đặt rồi thì không đổi, vì là khoá của dữ liệu), `MLS_API_URL` (HTTPS, phần đứng trước `/Property`), `MLS_CLIENT_SECRET`. Nếu họ dùng OAuth client credentials thì thêm `MLS_TOKEN_URL` và `MLS_CLIENT_ID`; nếu họ đưa sẵn một token thì để trống hai biến đó.
2. Đặt `MLS_PHOTO_HOSTS` là tên miền ảnh của MLS, giống nhau ở API và web, rồi build lại web. Ảnh ở tên miền khác bị bỏ.
3. Thêm `mlsImport` vào `FEATURE_FLAGS`.

Mỗi 15 phút đọc phần vừa đổi, mỗi ngày đối chiếu toàn bộ mã nhà một lần để ẩn nhà đã bị xoá khỏi MLS. API phải đang chạy liên tục. Xem kết quả ở bảng `ListingSync` (`lastRunAt`, `lastError`) và log `MlsSyncService`; nhà bị bỏ qua có mã và lý do trong log. Nguồn bỗng thiếu quá nửa số nhà thì không ẩn hàng loạt mà báo lỗi, vì thường là nguồn hỏng.

Khách hỏi về nhà của MLS thì tin về các quản lý của công ty đứng tên trang (`SITE_BROKERAGE_ID`).

Thử ở local bằng nguồn giả: `npm run mls:fake -w @homes/api`, giá trị biến ghi sẵn trong `apps/api/.env.example`.

## Khoá Turnstile (chống bot)

Miễn phí. Trong [Cloudflare Turnstile](https://dash.cloudflare.com/?to=/:account/turnstile) tạo widget kiểu Managed, khai báo domain của web. Site key đặt vào `NEXT_PUBLIC_TURNSTILE_SITE_KEY` rồi build lại web; secret key đặt vào `TURNSTILE_SECRET` ở API. Đưa web lên trước API: chỉ API có khoá thì mọi form bị từ chối.

### Thử gửi mail thật từ máy local

Mặc định mọi mail ở local nằm trong Mailpit (http://localhost:8025), không ra ngoài. Muốn nhận ở Gmail thật mà chưa có Resend:

1. Bật xác minh 2 bước cho tài khoản Google, rồi tạo App Password ở https://myaccount.google.com/apppasswords.
2. Trong `apps/api/.env`: `SMTP_URL=smtps://ten%40gmail.com:<16 ký tự, bỏ dấu cách>@smtp.gmail.com:465` và `MAIL_FROM=Homes <ten@gmail.com>`. Dấu `@` trong tên phải viết là `%40`.
3. Tắt rồi chạy lại `npm run dev`. Chỉ để thử: Gmail giới hạn số mail mỗi ngày, production dùng Resend.

E2E luôn dùng Mailpit, không gửi ra ngoài dù có hai dòng này.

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
