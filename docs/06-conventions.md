# Quy ước

## Git

`main` là production, `develop` là nhánh tích hợp. Nhánh `<type>/<số-issue>-<mô-tả>`, PR vào `develop` dùng squash merge. Commit theo Conventional Commits (tiêu đề tiếng Anh, thể mệnh lệnh).

## Test

- Unit: logic thuần (shared, search-params, utils) và component có logic.
- Integration (API): chạy với Postgres thật; mọi test quyền có ca người dùng khác.
- E2E: Playwright + axe cho các trang công khai chính.
- Kiểm tra hợp đồng: `npm run api:contract` rồi `git diff` không đổi (CI).

## Đặt tên

File `kebab-case`; component `PascalCase`; hook `useXxx`; Zod schema `xxxSchema`; type suy ra từ schema.

## Definition of Done

Lint, typecheck, test, build xanh; đủ 4 trạng thái UI; không chữ cứng; cập nhật `docs/` nếu đổi API, DB, token; đánh dấu `docs/07-progress.md`.

## Env

Biến mới thêm vào `.env.example` và file kiểm tra Zod (`apps/api/src/config/env.ts` hoặc `apps/web/src/env.ts`).
