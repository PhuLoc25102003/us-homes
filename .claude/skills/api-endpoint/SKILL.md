---
name: api-endpoint
description: Dùng khi thêm hoặc sửa một endpoint REST trong apps/api của us-homes, gồm validate, phân quyền, mã lỗi, phân trang, Swagger và test. Nếu cần cả giao diện, dùng new-feature.
---

# Thêm hoặc sửa endpoint

Đọc trước: `docs/03-api.md`, `docs/04-security.md`. Không đổi ngầm hợp đồng `/api/v1`. Thay đổi phá vỡ tương thích phải đi qua `/api/v2`.

## Code mẫu: mở file thật trước khi viết

| Cần làm                                           | Chép cấu trúc từ                         |
| ------------------------------------------------- | ---------------------------------------- |
| Danh sách công khai, chi tiết, tạo, sửa, xoá      | `apps/api/src/modules/listings/`         |
| Dữ liệu riêng của người gọi                       | `apps/api/src/modules/saved-homes/`      |
| Form công khai chống spam, danh sách theo công ty | `apps/api/src/modules/leads/`            |
| Schema request và response                        | `packages/shared/src/schemas/listing.ts` |

Mỗi module có đúng bốn file: `<tên>.module.ts`, `<tên>.controller.ts`, `<tên>.service.ts`, `<tên>.repository.ts`. Module mới tạo bằng `npm run gen -- module --args <tên-số-nhiều> <tên-số-ít>` (kebab-case): lệnh này tạo cả schema, integration test và đăng ký vào `apps/api/src/app.module.ts`. Sau đó sửa các chỗ `TODO`.

## Nền có sẵn

| Cần                    | Dùng                                                                                                       |
| ---------------------- | ---------------------------------------------------------------------------------------------------------- |
| Validate input         | `ZodValidationPipe` trong `common/pipes/zod-validation.pipe.ts`                                            |
| Khai báo OpenAPI       | `@ApiZodBody(schema)`, `@ApiZodQuery(schema)`, `@ApiZodResponse(schema, status)` trong `common/decorators` |
| Bọc dữ liệu trả về     | `ok()` trong `common/base/pagination.ts`                                                                   |
| Phân trang             | `cursorPaginationSchema` (shared), `cursorPage()`, `decodeCursor()`                                        |
| Cache trang công khai  | `@PublicCache()`                                                                                           |
| Lỗi nghiệp vụ          | `AppError` với mã trong `ERROR_CODES` (`packages/shared/src/errors.ts`)                                    |
| Ghi hành động nhạy cảm | `AuditService`                                                                                             |
| Chống bot              | `TurnstileService`                                                                                         |

## Các bước

1. Định nghĩa hoặc dùng lại schema trong `packages/shared/src/schemas`, export từ `packages/shared/src/index.ts`, rồi `npm run build -w @homes/shared`.
2. Thêm mã lỗi vào `errors.ts` nếu cần.
3. Viết repository, service, controller.
4. Chọn đúng một mức truy cập:

| Ai được gọi         | Khai báo                                                                       |
| ------------------- | ------------------------------------------------------------------------------ |
| Ai cũng gọi được    | `@Public()`                                                                    |
| Khách và người dùng | `@OptionalAuth()`, đọc bằng `@OptionalUser()`                                  |
| Đã đăng nhập        | Không thêm gì, `AuthGuard` đã áp dụng. Lọc theo `user.id` của `@CurrentUser()` |
| Theo vai trò        | `@Roles('AGENT', 'BROKER_ADMIN', 'ADMIN')`, `ADMIN` cũng phải ghi rõ           |
| Chủ tài nguyên      | `@CheckOwnership('listing')`                                                   |

5. Viết test.
6. Chạy `npm run api:contract` và commit cả `apps/web/src/lib/api/schema.d.ts`.
7. Cập nhật bảng endpoint trong `docs/03-api.md`.

## Quy tắc theo lớp

- **Controller:** chỉ nhận request, gọi service, khai báo quyền và OpenAPI.
- **Service:** chứa nghiệp vụ, ném `AppError`, đổi bản ghi thành dạng trả về. Không nhận `request`; cần IP thì controller truyền `request.ip`.
- **Repository:** kế thừa `BaseRepository`, là nơi duy nhất gọi Prisma, luôn dùng `select`, luôn lọc `deletedAt: null` với bảng xoá mềm.
- **Danh sách:** lấy `limit + 1` bản ghi rồi đưa qua `cursorPage()`. `sort` đối chiếu với bảng cố định như `ORDER_BY` trong `listings.repository.ts`, không đưa thẳng vào `orderBy`.
- **Tách tenant:** lọc bằng `brokerageId` lấy từ `@CurrentUser()`. Không nhận `brokerageId`, `agentId`, `role` từ client.
- **Tài nguyên mới cần kiểm tra sở hữu:** thêm vào `OwnedResource` và `OwnershipRepository`, rồi thêm vào `RESOURCES` trong `ownership.guard.ts`.
- **Ghi `AuditLog`:** xem hoặc xuất lead, đổi quyền, sửa hoặc xoá listing.

## Test

Đặt trong `apps/api/test/<tên>.integration.test.ts`. Test chạy trên database `<tên>_test`, không đụng dữ liệu dev, cần `npm run db:up`. File thật: `apps/api/test/listings.integration.test.ts`.

```ts
import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, expect, it } from 'vitest';
import { PrismaService } from '../src/infrastructure/prisma/prisma.service';
import { createTestApp } from './support/app';
import { resetDatabase } from './support/database';
import { createListing, createUser } from './support/factories';

let app: NestFastifyApplication;
let prisma: PrismaService;

beforeAll(async () => {
  app = await createTestApp();
  prisma = app.get(PrismaService);
});
beforeEach(() => resetDatabase(prisma));
afterAll(() => app.close());

it('agent B không sửa được listing của agent A', async () => {
  const a = await createUser(app, { role: 'AGENT' });
  const b = await createUser(app, { role: 'AGENT' });
  const listing = await createListing(app, { agentId: a.id });

  await request(app.getHttpServer())
    .patch(`/api/v1/listings/${listing.id}`)
    .set(b.auth)
    .send({ priceUsd: 1 })
    .expect(403);

  const after = await prisma.listing.findUniqueOrThrow({ where: { id: listing.id } });
  expect(after.priceUsd).toBe(500_000);
});
```

Endpoint giới hạn theo IP (đăng ký, đăng nhập, gửi lead): thêm `.set(freshIp())` để các ca không chặn lẫn nhau.

## Checklist cuối

- [ ] Body và query đều qua `ZodValidationPipe` với schema từ shared
- [ ] Đúng một mức truy cập; dữ liệu lọc theo `user.id` hoặc `brokerageId`, hoặc qua `@CheckOwnership`
- [ ] Danh sách công khai dùng cursor, trả `{ data, meta }`, `limit` tối đa 50
- [ ] Mỗi endpoint có body trả về đều có `@ApiZodResponse`
- [ ] Test có 401, 403, 400 khi áp dụng, thành công, và "B không đọc được của A"
- [ ] Hành động nhạy cảm ghi `AuditLog`, log không chứa email, SĐT, nội dung lead
- [ ] `npm run api:contract` đã chạy, `docs/03-api.md` đã cập nhật
