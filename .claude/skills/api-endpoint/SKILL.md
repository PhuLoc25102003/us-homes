---
name: api-endpoint
description: Dùng khi thêm hoặc sửa một endpoint REST trong apps/api của us-homes, gồm validate, phân quyền, mã lỗi, phân trang, Swagger và test. Nếu cần cả giao diện, dùng new-feature.
---

> **Khác với ví dụ bên dưới (lấy từ vocab-app):** danh sách công khai dùng cursor (`cursorPaginationSchema`, `cursorPage` trong `common/base/pagination.ts`), không dùng offset; response khai báo bằng `@ApiZodResponse(schema)` (không dùng Swagger decorator tay); tách tenant bằng `brokerageId`; hành động nhạy cảm ghi `AuditLog`; xong thì chạy `npm run api:contract`. Mẫu thật: `apps/api/src/modules/listings`.

# Thêm hoặc sửa endpoint

Đọc trước: `docs/03-api.md`, `docs/04-security.md`. Không đổi ngầm hợp đồng `/api/v1`. Thay đổi phá vỡ tương thích phải đi qua `/api/v2`.

## Nền có sẵn

| Cần                        | Dùng                                                                    |
| -------------------------- | ----------------------------------------------------------------------- |
| Mã lỗi                     | `ERROR_CODES` trong `packages/shared/src/errors.ts`                     |
| Lỗi nghiệp vụ              | `AppError` trong `apps/api/src/common/errors/app-error.ts`              |
| Tham số danh sách          | `paginationSchema`, type `Pagination` từ `@homes/shared`                |
| Dữ liệu trả về, phân trang | `ok()`, `paginated()`, `toSkipTake()` trong `common/base/pagination.ts` |
| Tài liệu API               | Swagger tại `/api/docs`, cấu hình ở `src/config/swagger.ts`             |

`sort` phải được đối chiếu với danh sách trường cho phép trong repository. Không đưa thẳng vào `orderBy`.

`@Roles()`, `@CheckOwnership()`, `@CurrentUser()` nằm trong `common/decorators`, các guard nằm trong `common/guards` và đã chạy toàn cục. Tài nguyên mới cần kiểm tra sở hữu thì thêm vào `OwnershipRepository` và `RESOURCES` trong `ownership.guard.ts`.

## Các bước

1. Định nghĩa hoặc dùng lại schema trong `packages/shared/src/schemas`, rồi `npm run build -w @homes/shared`.
2. Thêm mã lỗi vào `errors.ts` nếu cần.
3. Viết repository, service, controller.
4. Chọn đúng một mức truy cập:

| Ai được gọi         | Khai báo                                      |
| ------------------- | --------------------------------------------- |
| Ai cũng gọi được    | `@Public()`                                   |
| Khách và người dùng | `@OptionalAuth()`, đọc bằng `@OptionalUser()` |
| Đã đăng nhập        | Không thêm gì, `AuthGuard` đã áp dụng         |
| Theo vai trò        | `@Roles('TEACHER', 'ADMIN')`                  |
| Chủ tài nguyên      | `@CheckOwnership('set')`                      |

5. Thêm Swagger decorator và test.
6. Cập nhật bảng endpoint trong `docs/03-api.md`.

## Mẫu

```ts
@ApiTags('sets')
@ApiBearerAuth()
@Controller('sets')
export class SetsController {
  constructor(private readonly sets: SetsService) {}

  @Public()
  @Get('public')
  @ApiOperation({ summary: 'Tìm bộ từ công khai' })
  findPublic(@Query(new ZodValidationPipe(paginationSchema)) query: Pagination) {
    return this.sets.findPublic(query);
  }

  @Patch(':id')
  @CheckOwnership('set')
  @ApiOperation({ summary: 'Sửa thông tin bộ từ' })
  update(@Param('id') id: string, @Body(new ZodValidationPipe(updateSetSchema)) dto: UpdateSetDto) {
    return this.sets.update(id, dto);
  }
}
```

```ts
@Injectable()
export class SetsService {
  constructor(private readonly repository: SetsRepository) {}

  async findPublic(query: Pagination) {
    const [items, total] = await this.repository.findPublic(query);
    return paginated(items, total, query);
  }

  async update(id: string, dto: UpdateSetDto) {
    const set = await this.repository.update(id, dto);
    if (!set) {
      throw new AppError(ERROR_CODES.SET_NOT_FOUND, 'Không tìm thấy bộ từ', HttpStatus.NOT_FOUND);
    }
    return ok(set);
  }
}
```

```ts
@Injectable()
export class SetsRepository extends BaseRepository {
  constructor(prisma: PrismaService) {
    super(prisma);
  }

  findPublic(query: Pagination) {
    const where = { visibility: 'PUBLIC', deletedAt: null } as const;
    return Promise.all([
      this.prisma.studySet.findMany({
        where,
        ...toSkipTake(query),
        orderBy: { updatedAt: 'desc' },
      }),
      this.prisma.studySet.count({ where }),
    ]);
  }
}
```

## Test

Đặt trong `apps/api/test/<tên>.integration.test.ts`. Test chạy trên database `<tên>_test`, không đụng dữ liệu dev.

```ts
let app: NestFastifyApplication;
let prisma: PrismaService;

beforeAll(async () => {
  app = await createTestApp();
  prisma = app.get(PrismaService);
});

beforeEach(() => resetDatabase(prisma));
afterAll(() => app.close());

it('trả 401 khi chưa đăng nhập', async () => {
  await request(app.getHttpServer()).patch(`/api/v1/sets/${id}`).send({ title: 'A' }).expect(401);
});
```

## Checklist cuối

- [ ] Body, query và param có input tự do đều qua `ZodValidationPipe` với schema từ shared
- [ ] `@Public`, `@Roles`, `@CheckOwnership` đúng mức truy cập
- [ ] Query không tin `id` một mình, có `ownerId` hoặc qua `OwnershipGuard`
- [ ] Lỗi nghiệp vụ dùng `AppError` với mã trong `errors.ts`
- [ ] Danh sách dùng `paginationSchema`, trả `{ data, meta }`, `limit` tối đa 100
- [ ] Có Swagger decorator
- [ ] Test có 401, 403 khi áp dụng, 400 và trường hợp thành công
- [ ] `docs/03-api.md` đã cập nhật
