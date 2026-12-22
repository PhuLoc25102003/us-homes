# API

Tiền tố `/api/v1`. Tài liệu sống ở `/api/docs` (OpenAPI). Web sinh kiểu từ OpenAPI bằng `npm run api:contract`.

| Method            | Đường dẫn                                          | Quyền     | Ghi chú                                  |
| ----------------- | -------------------------------------------------- | --------- | ---------------------------------------- |
| GET               | /listings                                          | Công khai | Cursor, bộ lọc, `Cache-Control` + ETag   |
| GET               | /listings/map                                      | Công khai | Theo `bbox`, tối đa 200                  |
| GET               | /listings/featured                                 | Công khai | Nhà đầu trang chủ, kèm ảnh ngày và đêm   |
| GET               | /listings/areas                                    | Công khai | Thành phố có nhà bán, tối đa 6           |
| GET               | /listings/:id                                      | Công khai | Kèm ảnh, nguồn, agent                    |
| POST/PATCH/DELETE | /listings                                          | AGENT+    | Chỉ listing của brokerage mình           |
| GET/PUT/DELETE    | /saved-homes(/:id)                                 | Đăng nhập | Giới hạn số nhà lưu                      |
| POST              | /leads                                             | Công khai | Rate limit, Turnstile, bằng chứng đồng ý |
| GET               | /leads                                             | AGENT+    | Ghi AuditLog                             |
| POST              | /auth/register, login, refresh, logout, logout-all | Xem 04    | Cookie httpOnly                          |
| GET               | /users/me                                          | Đăng nhập |                                          |
| GET               | /health                                            | Công khai |                                          |

## Quy ước

- Lỗi: `{ error: { code, message, details, requestId } }`, mã ở `packages/shared/src/errors.ts`.
- Danh sách cursor: `?cursor=&limit=` (tối đa 50), trả `{ data, meta: { nextCursor, limit } }`.
- Mọi response khai báo bằng `@ApiZodResponse(schema)`.
