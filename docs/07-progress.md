# Tiến độ

Khung sườn đã dựng; chưa chạy thực tế toàn bộ. Việc còn lại (theo playbook), đánh `[x]` khi xong kèm số PR.

## Việc tiếp theo

- [ ] Xác minh khung sườn: `npm install`, migrate, seed, `api:contract`, lint, typecheck, test, build, E2E.
- [ ] Integration test API: luồng auth, IDOR (B không đọc được của A), listings, leads.

## Bảo mật và pháp lý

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
