# Quy ước

## Git

`main` là production, `develop` là nhánh tích hợp. Nhánh `<type>/<số-issue>-<mô-tả>`, PR vào `develop` dùng squash merge; PR gộp nhiều task, mỗi task một commit, dùng merge commit. Commit theo Conventional Commits (tiêu đề tiếng Anh, thể mệnh lệnh, tối đa 72 ký tự); hook `commit-msg` chạy commitlint và chặn tiêu đề sai dạng.

## Sinh khung code

Mẫu nằm ở `turbo/generators/templates`. Đổi cấu trúc module hoặc feature thì sửa mẫu cùng commit.

```bash
npm run gen -- module --args saved-searches saved-search    # API: schema, 4 file, integration test
npm run gen -- feature --args saved-searches saved-search   # web: queries, hooks, danh sách, key i18n
```

## Luật được kiểm tra tự động

| Luật                                                         | Nơi kiểm tra                            |
| ------------------------------------------------------------ | --------------------------------------- |
| Ranh giới import giữa các lớp                                | `packages/eslint-config/boundaries.mjs` |
| Mã hex, màu và cỡ chữ mặc định của Tailwind                  | `apps/web/eslint.config.mjs`            |
| `useMemo`, `useCallback`, `memo` viết tay                    | `apps/web/eslint.config.mjs`            |
| `fetch` ngoài `lib/api`, `queryKey` trong component          | `apps/web/eslint.config.mjs`            |
| Đường dẫn ngoài `lib/routes.ts`, `next/link` ngoài `AppLink` | `apps/web/eslint.config.mjs`            |
| Chữ cứng trong JSX                                           | `scripts/check-hardcoded-text.mjs`      |
| Dependency runtime ngoài danh sách                           | `scripts/check-tech-stack.mjs`          |

Không tắt luật bằng `eslint-disable`. Luật bắt nhầm thì sửa luật.

## Test

- Unit: logic thuần (shared, search-params, utils) và component có logic.
- Integration (API): chạy với Postgres thật; mọi test quyền có ca người dùng khác.
- E2E: Playwright + axe cho các trang công khai chính. CI chia theo file test làm hai phần chạy song song, mỗi phần một database mới: file này không được dựa vào dữ liệu do file kia tạo ra. Thêm file thì giữ hai phần lâu gần bằng nhau.
- Kiểm tra hợp đồng: `npm run api:contract` rồi `git diff` không đổi (CI).

## Đặt tên

File `kebab-case`; component `PascalCase`; hook `useXxx`; Zod schema `xxxSchema`; type suy ra từ schema.

## Definition of Done

Lint, typecheck, test, build xanh; đủ 4 trạng thái UI; không chữ cứng; cập nhật `docs/` nếu đổi API, DB, token; đánh dấu `docs/07-progress.md`.

## Env

Biến mới thêm vào `.env.example` và file kiểm tra Zod (`apps/api/src/config/env.ts` hoặc `apps/web/src/env.ts`).
