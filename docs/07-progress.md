# Tiến độ

Khung sườn đã dựng và chạy được: lint, typecheck, test, build, E2E đều qua (22/12/2026). Việc còn lại (theo playbook), đánh `[x]` khi xong kèm số PR.

## Việc tiếp theo

- [x] Xác minh khung sườn: `npm install`, migrate, seed, `api:contract`, lint, typecheck, test, build, E2E.
- [x] Integration test API: luồng auth, saved-homes, leads, listings, kể cả ca "B không đọc được của A".
- [x] Rào chắn tự động: luật ESLint cho token và React Compiler, danh sách thư viện, commitlint, `npm run gen`.

## Chuyển sang thư viện chuẩn

Theo `docs/09-tech-stack.md`.

- [x] Bản đồ dùng react-map-gl, không tạo lại bản đồ khi `listings` đổi, gắn vào trang tìm kiếm (#11).
- [x] Redis dùng @upstash/redis; log dùng nestjs-pino (#11).
- [x] Field, select, textarea theo shadcn/ui; thông báo dùng sonner. Dialog thêm khi có màn hình cần (#11).
- [x] Trì hoãn ô nhập chữ trong `search-filters.tsx`; nút lưu nhà lấy dữ liệu bằng `select` (#11).
- [x] Chốt Better Auth hay mở rộng auth hiện có: dùng Better Auth (ADR 0008) (#11).
- [ ] Gom cụm marker khi nhiều nhà nằm sát nhau (clustering của MapLibre).
- [x] Routing: ISR cho trang nhà và khu vực, đường dẫn tập trung (ADR 0007) (#11).
- [x] Loading đồng bộ toàn web: khung chờ chung, thanh tiến trình khi chuyển trang (#11).

## Bảo mật và pháp lý

- [ ] Chuyển đăng nhập sang Better Auth theo ADR 0008 (cần hạ tầng gửi mail). Làm trước ba việc dưới.
- [ ] MFA (TOTP) cho AGENT, BROKER_ADMIN, ADMIN; passkeys.
- [ ] Turnstile widget ở form lead và đăng ký.
- [ ] Quên mật khẩu, xác minh email (cần hạ tầng gửi mail).
- [ ] CCPA: nút "Do Not Sell or Share", đọc Global Privacy Control.
- [ ] Fair Housing: lọc từ ngữ phân biệt trong mô tả listing.
- [ ] Văn bản pháp lý thật (privacy, terms) do luật sư duyệt.
- [ ] Xoá và xuất dữ liệu cá nhân theo yêu cầu.

## Dữ liệu và hạ tầng

- [ ] Nhập listing từ MLS/IDX (BullMQ + cron, đồng bộ tăng dần theo `source`, `externalId`).
- [ ] Webhook `revalidateTag` khi listing đổi; `generateSitemaps` khi >50.000 URL.
- [ ] Sentry + OpenTelemetry; feature flags.
- [ ] MSW và Testcontainers cho test.
- [ ] Ảnh qua CDN (Cloudinary/imgix), `opengraph-image` cho trang chi tiết.

## Trải nghiệm

- [ ] Bản đồ: tìm khi kéo (`/listings/map` theo bbox), cụm marker.
- [ ] View Transitions: nối chuyển cảnh ảnh card → chi tiết (đã đặt `viewTransitionName`).
- [ ] Tìm kiếm đã lưu và thông báo nhà mới.
- [ ] Trang "nhà tương tự", khu vực theo ZIP.
