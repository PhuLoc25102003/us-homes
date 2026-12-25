# us-homes

Web tìm, xem và liên hệ mua nhà ở Mỹ (tên làm việc `homes`, scope `@homes/*`; đổi tên bằng tìm và thay `@homes`, `us-homes`).
Monorepo npm workspaces + Turborepo gồm Next.js 16, NestJS 11 + Fastify, Prisma 7, PostgreSQL + PostGIS.

## Lệnh thường dùng

Chỉ dùng npm. Chạy ở gốc repo, dùng Node 24 (`.nvmrc`).

```bash
npm run dev          # web :3000, api :4000, shared watch
npm run build
npm test             # cần Postgres (PostGIS) đang chạy
npm run test:e2e     # Playwright, cần Postgres và Mailpit, database homes_e2e, cổng 3100 và 4100
npm run lint
npm run typecheck
npm run knip         # code và dependency thừa
npm run format
npm run gen -- module --args <tên-số-nhiều> <tên-số-ít>    # khung module API; `feature` cho web

npm run db:up        # docker compose up -d (Postgres + PostGIS, Redis, Mailpit :8025)
npm run db:down
npm run db:migrate -- --name ten_migration
npm run prisma:deploy -w @homes/api
npm run prisma:seed -w @homes/api    # dữ liệu demo
npm run prisma:seed:more -w @homes/api    # thêm nhà ở nhiều thành phố, chỉ để xem trên máy
npm run api:contract                 # sinh lại apps/web/src/lib/api/schema.d.ts từ OpenAPI
```

## Bản đồ thư mục

```text
apps/web/src
  app/[locale]/        Routing: trang chủ, homes, areas, sell, agents, [state]/[city], account, (auth)/{login,signup}, pháp lý
  proxy.ts             Ngôn ngữ trong URL, CSP có nonce cho /account và các trang đăng nhập
  features/<tên>/      queries.ts, hooks.ts, components/: listings, leads, agents, seller-requests, auth
  components/ui|common Thành phần cơ bản và dùng chung
  lib/api/             client openapi-fetch có kiểu (browser và server)
  lib/i18n/            en, es, zh, tl, vi, ar, fr, ko; mỗi ngôn ngữ một URL
apps/api/src
  config/ common/ infrastructure/ modules/{auth,users,listings,saved-homes,search-groups,leads,seller-requests,agents,brokerages,mls,feature-flags,health}
packages/shared/src    Zod schema, mã lỗi, logic dùng chung (mortgage, slug, JSON-LD)
docs/                  Tài liệu và ADR
```

Dự án đang ở dạng khung sườn. Việc chưa làm nằm ở `docs/07-progress.md`: xem trước khi giả định một tính năng đã có.

## Quy tắc bắt buộc

1. Backend đi theo Controller → Service → Repository. Chỉ repository gọi Prisma.
2. Zod schema và type dùng chung đặt ở `@homes/shared`. Sửa xong phải build lại shared.
3. Input API đi qua `ZodValidationPipe`. Response khai báo bằng `@ApiZodResponse` để OpenAPI, rồi `schema.d.ts`, luôn đúng kiểu. Đổi endpoint thì chạy `npm run api:contract` (CI kiểm tra).
4. Mọi route cần đăng nhập, trừ route có `@Public()`. Không nới lỏng `AuthGuard`.
5. Vai trò dùng `@Roles`, quyền sở hữu và tách tenant dùng `brokerageId` cùng guard. Không viết lại `if (ownerId !== userId)` trong service. Mọi test quyền phải có ca "người dùng B không đọc được dữ liệu của A".
6. Lỗi nghiệp vụ dùng `AppError` với mã trong `packages/shared/src/errors.ts`. Dạng lỗi: `{ error: { code, message, details, requestId } }`.
7. Danh sách công khai dùng cursor (`cursor`, `limit` tối đa 50), trả `{ data, meta: { nextCursor } }`. Danh sách trong khu quản lý được chia theo số trang (`page`). Danh sách nào cũng phải tính trước lúc dữ liệu nhiều: xem `docs/10-design-direction.md`, mục "Dữ liệu nhiều thì sao".
8. Frontend gọi API qua `lib/api` (typed client) trong `features/*/queries.ts`. Component không gọi `fetch`; `components/` không import `apps/api`.
9. Trạng thái tìm kiếm nằm trên URL (nuqs), dữ liệu server nằm ở TanStack Query: prefetch ở server, `HydrationBoundary`, không copy vào store.
10. Trang công khai phải render tĩnh hoặc ISR, không đọc cookie. Trang cần phiên hoặc nhập mật khẩu phải khớp `NONCE_PATHS` trong `proxy.ts` (CSP nonce).
11. Chỉ dùng design token trong `docs/05-ui-tokens.md`. Cấm mã hex và class màu mặc định của Tailwind trong `.tsx`.
12. Mọi chữ hiển thị đi qua i18n, đủ cả 8 ngôn ngữ; `npm run lint` chặn chữ cứng trong JSX.
13. Màn hình có dữ liệu phải đủ 4 trạng thái: loading, empty, error, success. Vùng bấm tối thiểu 44 px, tôn trọng `prefers-reduced-motion`, axe không có lỗi nghiêm trọng.
14. TypeScript strict, không dùng `any`.
15. Thay đổi database theo kiểu "thêm". Đổi tên hoặc xoá cột chia hai lần deploy. Không bao giờ lưu SSN, số thẻ, số tài khoản ngân hàng.
16. Hành động nhạy cảm (xem hay xuất lead, đổi quyền, xoá listing) ghi `AuditLog`.
17. Không commit `.env`. Biến mới phải có trong `.env.example` và `apps/api/src/config/env.ts` hoặc `apps/web/src/env.ts`.
18. Không tự viết thứ đã có thư viện: tra `docs/09-tech-stack.md` và dùng đúng thư viện trong bảng. Nhu cầu chưa có trong bảng thì hỏi trước khi cài hoặc tự viết; khi chạy `ship-task` thì tự chọn theo tiêu chí trong tài liệu đó.
19. Không tạo loại thư mục hoặc lớp mới. Module API theo `modules/listings`, tính năng web theo `features/listings`, tạo mới bằng `npm run gen`; thấy cần khác thì hỏi trước.
20. Commit theo Conventional Commits. Đổi API, database hoặc token thì cập nhật `docs/` cùng commit.

## Khi làm việc gì

| Khi làm                      | Đọc                                                   | Dùng skill     |
| ---------------------------- | ----------------------------------------------------- | -------------- |
| Tính năng FE + BE            | `docs/00`, `01`, `03`, `04`                           | `new-feature`  |
| Thêm hoặc sửa endpoint       | `docs/03-api.md`, `docs/04-security.md`               | `api-endpoint` |
| Component, trang, form       | `docs/05-ui-tokens.md`, `docs/10-design-direction.md` | `ui-component` |
| Đổi Prisma schema            | `docs/02-database.md`                                 | `db-migration` |
| Auth, quyền, dữ liệu cá nhân | `docs/04-security.md`                                 | `api-endpoint` |
| Thêm hoặc chọn thư viện      | `docs/09-tech-stack.md`                               | Không có       |
| Tên, test, Git, CI, env      | `docs/06-conventions.md`                              | `git-workflow` |
| Deploy                       | `docs/08-deploy.md`                                   | Không có       |
| Chọn việc tiếp theo          | `docs/07-progress.md`, `docs/11-product-features.md`  | `ship-task`    |
| Quyết định kiến trúc         | `docs/adr/`                                           | Không có       |
| Trước khi commit hoặc PR     | `docs/06-conventions.md`, `docs/04-security.md`       | `code-review`  |
