# Cấu trúc code

Xem bản đồ thư mục trong `CLAUDE.md`.

## Luồng dữ liệu ở web

```text
URL (nuqs) → queries.ts (queryOptions, nhận Api) → server: publicApi/sessionApi prefetch
                                                   → browser: browserApi (cookie httpOnly)
```

`listingsInfiniteOptions(filters, api)` dùng chung cho server và browser; key chỉ khai báo ở `listingKeys`.

Không đặt `loading.tsx` phía trên trang công khai: Next sẽ gửi mã 200 trước khi trang kịp gọi `notFound()` hay `permanentRedirect()`, làm mất 404 và 308 cho Google. `loading.tsx` chỉ dùng dưới `/account`.

## Hiện trạng

Đã có: web (trang chủ, `/homes`, chi tiết, khu vực, bán nhà, agent, khu quản lý nhà, hộp thư và hồ sơ agent, saved, đăng nhập, đăng ký, pháp lý), API (auth, users, listings, saved-homes, search-groups, leads, seller-requests, agents, brokerages, feature-flags, health), shared (schema, mortgage, slug, JSON-LD, nhắc từ ngữ Fair Housing).
Chưa có: danh sách trong `docs/07-progress.md`.

## Ranh giới

ESLint `boundaries` chặn `components/` import `features/`, và web import API. Thêm ranh giới mới ở `packages/eslint-config`.

Đường dẫn nội bộ khai báo ở `apps/web/src/lib/routes.ts`; link dùng `components/common/app-link.tsx`. Lý do ở ADR 0007.
