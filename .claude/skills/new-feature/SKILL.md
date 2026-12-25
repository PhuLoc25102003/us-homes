---
name: new-feature
description: Dùng khi thêm một tính năng trọn vẹn cần cả backend và frontend trong us-homes, ví dụ tìm kiếm đã lưu, quản lý listing cho agent, hộp thư lead. Không dùng khi chỉ sửa một endpoint (api-endpoint) hoặc chỉ sửa giao diện (ui-component).
---

# Thêm tính năng trọn vẹn

Đọc trước: `docs/00-overview.md`, `docs/01-code-structure.md`, `docs/03-api.md`, `docs/04-security.md`, `docs/09-tech-stack.md`. Xem `docs/07-progress.md` trước khi giả định một tính năng đã có.

## Mẫu chuẩn

Tính năng `listings` là mẫu. Mở các file này và giữ đúng cấu trúc:

| Lớp                     | File mẫu                                                           |
| ----------------------- | ------------------------------------------------------------------ |
| Schema dùng chung       | `packages/shared/src/schemas/listing.ts`                           |
| API                     | `apps/api/src/modules/listings/`                                   |
| Query key, query option | `apps/web/src/features/listings/queries.ts`                        |
| Hook, mutation          | `apps/web/src/features/listings/hooks.ts`                          |
| Trạng thái trên URL     | `apps/web/src/features/listings/search-params.ts`                  |
| Component đủ trạng thái | `apps/web/src/features/listings/components/search-results.tsx`     |
| Form                    | `apps/web/src/features/listings/components/contact-agent-form.tsx` |
| Trang công khai         | `apps/web/src/app/[locale]/homes/page.tsx`                         |
| Trang cần đăng nhập     | `apps/web/src/app/[locale]/account/saved/page.tsx`                 |

Không tạo thư mục hoặc lớp ngoài các loại trên. Thấy cần loại mới thì dừng lại và hỏi người dùng.

## Các bước, làm đúng thứ tự

Khung file tạo bằng lệnh, không chép tay. Chạy `npm run gen -- module --args <tên-số-nhiều> <tên-số-ít>` trước bước 1 và `npm run gen -- feature --args <tên-số-nhiều> <tên-số-ít>` trước bước 5, rồi sửa các chỗ `TODO`.

1. **Schema:** tạo `packages/shared/src/schemas/<tên>.ts`, export từ `packages/shared/src/index.ts`, thêm mã lỗi vào `packages/shared/src/errors.ts`, chạy `npm run build -w @homes/shared`.
2. **Database:** nếu đổi dữ liệu, dùng skill `db-migration`.
3. **API và integration test:** dùng skill `api-endpoint`.
4. **Hợp đồng:** chạy `npm run api:contract` để web có kiểu mới.
5. **`features/<tên>/queries.ts`:** khai báo `<tên>Keys` và các hàm trả về `queryOptions`, nhận `api: Api` làm tham số.
6. **`features/<tên>/hooks.ts`:** gọi các option trên với `browserApi`. Mutation xong thì `invalidateQueries` theo key.
7. **Component:** dùng skill `ui-component`.
8. **Trang trong `app/[locale]/`:** prefetch ở server, bọc `HydrationBoundary`, không chứa nghiệp vụ.
9. **Chữ hiển thị:** thêm key vào `locales/<ngôn ngữ>/common.json` của cả 8 ngôn ngữ. `locales.test.ts` báo chỗ thiếu.
10. **Tài liệu:** cập nhật `docs/03-api.md`, `docs/07-progress.md`, và `docs/02-database.md` hoặc `docs/05-ui-tokens.md` nếu có đổi.

## Mẫu `queries.ts`

```ts
import { queryOptions } from '@tanstack/react-query';
import { toHttpError } from '@/lib/api/http-error';
import type { Api } from '@/lib/api/types';

export const savedHomeKeys = { all: ['saved-homes'] as const };

export function savedHomesOptions(api: Api) {
  return queryOptions({
    queryKey: savedHomeKeys.all,
    queryFn: async ({ signal }) => {
      const { data, error, response } = await api.GET('/api/v1/saved-homes', { signal });
      if (!data) throw toHttpError(response.status, error);
      return data.data;
    },
  });
}
```

## Client API nào ở đâu

| Nơi chạy                | Dùng                                                     |
| ----------------------- | -------------------------------------------------------- |
| Trình duyệt, trong hook | `browserApi` từ `lib/api/client.ts`                      |
| Server, trang công khai | `publicApi({ revalidate, tags })` từ `lib/api/server.ts` |
| Server, dưới `/account` | `await sessionApi()` từ `lib/api/server.ts`              |

## Checklist cuối

- [ ] Schema ở `@homes/shared`, dùng cho cả API và form
- [ ] Không tự viết `queryKey` hay `fetch` trong component
- [ ] Trạng thái lọc, sắp xếp, tab nằm trên URL; dữ liệu server chỉ nằm trong TanStack Query
- [ ] Trang công khai không đọc cookie
- [ ] Đạt checklist của `api-endpoint` và `ui-component`
- [ ] Không thêm thư viện ngoài `docs/09-tech-stack.md`
- [ ] `npm run lint`, `npm run typecheck`, `npm test`, `npm run build` đều qua
- [ ] Chạy skill `code-review` trước khi commit
