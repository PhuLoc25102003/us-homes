# API

Tiền tố `/api/v1`. Tài liệu sống ở `/api/docs` (OpenAPI). Web sinh kiểu từ OpenAPI bằng `npm run api:contract`.

| Method            | Đường dẫn                                           | Quyền                  | Ghi chú                                                                                                                                       |
| ----------------- | --------------------------------------------------- | ---------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| GET               | /listings                                           | Công khai              | Cursor, bộ lọc (kể cả `minSqft`, `minYear`, `maxHoa`, `keyword`), `Cache-Control` + ETag                                                      |
| GET               | /listings/map                                       | Công khai              | Theo `bbox`, tối đa 200                                                                                                                       |
| GET               | /listings/relax                                     | Công khai              | Khi không có nhà: bỏ riêng điều kiện nào thì có, kèm số nhà, tối đa 3                                                                         |
| GET               | /listings/featured                                  | Công khai              | Nhà đầu trang chủ, kèm ảnh ngày và đêm                                                                                                        |
| GET               | /listings/areas                                     | Công khai              | Thành phố nhiều nhà nhất, tối đa 6, kèm ảnh; `meta` có tổng số nhà và số thành phố                                                            |
| GET               | /listings/cities                                    | Công khai              | Mọi thành phố có nhà bán, cho trang `/areas`                                                                                                  |
| GET               | /listings/areas/:state/:city                        | Công khai              | Tên thật của thành phố theo slug kèm tối đa 12 ZIP có nhà bán, `null` nếu chưa có nhà nào                                                     |
| GET               | /listings/sitemap                                   | Công khai              | Trang nhà được lập chỉ mục, `page` từ 0, mỗi lô 5.000                                                                                         |
| GET               | /listings/sitemap/areas                             | Công khai              | Thành phố và ZIP có từ 3 nhà đang bán                                                                                                         |
| GET               | /listings/:id/similar                               | Công khai              | Tối đa 3 nhà cùng thành phố, cùng loại trước rồi giá gần nhất                                                                                 |
| GET               | /listings/:id                                       | Công khai              | Kèm ảnh, nguồn, agent                                                                                                                         |
| GET               | /listings/:id/photos                                | Người sửa được nhà     | Ảnh theo thứ tự, ảnh đầu là ảnh bìa; `canUpload` là `false` khi chưa có kho ảnh                                                               |
| POST              | /listings/:id/photos                                | Người sửa được nhà     | `multipart/form-data`, một file JPEG, PNG, WebP tối đa 15 MB; tối đa 40 ảnh (422 `PHOTO_LIMIT`); 503 `UPLOAD_UNAVAILABLE` khi chưa có kho ảnh |
| PATCH             | /listings/:id/photos                                | Người sửa được nhà     | Thứ tự, mô tả, ngày đêm; ảnh không gửi lên thì đứng sau. Có ảnh lạ thì 409                                                                    |
| DELETE            | /listings/:id/photos/:photoId                       | Người sửa được nhà     | Ghi AuditLog                                                                                                                                  |
| GET               | /listings/managed                                   | AGENT+                 | Nhà của công ty mình (ADMIN: mọi nhà), mọi trạng thái, cursor, lọc `status`; kèm `canEdit`                                                    |
| GET               | /listings/managed/:id                               | AGENT+                 | Chi tiết để sửa, chỉ người được sửa                                                                                                           |
| POST/PATCH/DELETE | /listings(/:id)                                     | AGENT+                 | Ai được sửa: xem 04. PATCH gửi `null` để xoá trường không bắt buộc                                                                            |
| GET/PUT/DELETE    | /saved-homes(/:id)                                  | Đăng nhập              | Giới hạn số nhà lưu                                                                                                                           |
| GET, PUT          | /saved-homes/price-emails                           | Đăng nhập              | Bật, tắt email báo giảm giá các nhà đã lưu. Bật khi thiếu `MAIL_POSTAL_ADDRESS` trả 503                                                       |
| POST              | /saved-homes/unsubscribe?token=                     | Công khai              | Huỷ email báo giảm giá bằng mã trong mail, như của tìm kiếm đã lưu                                                                            |
| GET, POST         | /saved-searches                                     | Đăng nhập              | Bộ lọc đã lưu kèm số nhà mới từ lần xem cuối; tối đa 20, lưu trùng trả bản cũ                                                                 |
| POST              | /saved-searches/:id/viewed                          | Đăng nhập              | Đánh dấu đã xem, số nhà mới về 0                                                                                                              |
| PUT               | /saved-searches/:id/email                           | Đăng nhập              | Bật, tắt email báo nhà mới. Bật khi thiếu `MAIL_POSTAL_ADDRESS` trả 503                                                                       |
| POST              | /saved-searches/unsubscribe?token=                  | Công khai              | Huỷ mọi email báo nhà mới bằng mã trong mail; hộp thư gọi thẳng (RFC 8058). Mã sai trả 400 `LINK_INVALID`                                     |
| DELETE            | /saved-searches/:id                                 | Đăng nhập              | Id của người khác coi như không có                                                                                                            |
| POST              | /leads                                              | Công khai              | Rate limit, Turnstile, bằng chứng đồng ý; `tourDate`, `tourPart` để hẹn xem nhà                                                               |
| GET               | /leads                                              | AGENT+                 | Khách hỏi mua kèm tóm tắt căn nhà, cursor, lọc `status`. Ghi AuditLog                                                                         |
| GET               | /leads/counts                                       | AGENT, BROKER_ADMIN    | Số tin mới: khách mua và chủ nhà                                                                                                              |
| PATCH             | /leads/:id                                          | AGENT, BROKER_ADMIN    | Đổi `status`, `note`. Ngoài phạm vi được xem trả 404. Ghi AuditLog                                                                            |
| POST              | /seller-requests                                    | Công khai              | Chủ nhà hỏi giá. Rate limit, bằng chứng đồng ý. 503 nếu chưa rõ công ty của trang                                                             |
| GET               | /seller-requests                                    | AGENT+                 | Yêu cầu của công ty mình, cursor, lọc `status`. Ghi AuditLog                                                                                  |
| PATCH             | /seller-requests/:id                                | AGENT, BROKER_ADMIN    | Như `PATCH /leads/:id`, trong công ty mình                                                                                                    |
| GET               | /agents                                             | Công khai              | Hồ sơ đã đăng của công ty, cursor                                                                                                             |
| GET, PUT          | /agents/me                                          | AGENT, BROKER_ADMIN    | Hồ sơ công khai của chính mình; đăng cần số giấy phép. Ghi AuditLog                                                                           |
| PUT, DELETE       | /agents/me/photo                                    | AGENT, BROKER_ADMIN    | Đổi hoặc gỡ ảnh hồ sơ, cùng quy tắc file như ảnh nhà. Ghi AuditLog                                                                            |
| GET               | /agents/staff                                       | BROKER_ADMIN, ADMIN    | Nhân viên công ty mình (ADMIN: mọi nhân viên) và ai đã bật xác thực hai lớp, cursor                                                           |
| POST              | /agents/staff/:id/mfa/reset                         | BROKER_ADMIN, ADMIN    | Gỡ xác thực hai lớp cho người mất điện thoại, xem 04. Ghi AuditLog                                                                            |
| GET               | /brokerages/site                                    | Công khai              | Tên và giấy phép ở footer, `null` nếu chưa rõ                                                                                                 |
| POST              | /auth/register, login, logout, logout-all           | Xem 04                 | Cookie httpOnly. Đăng ký qua Turnstile. Chưa xác minh email thì login trả 403 `EMAIL_NOT_VERIFIED` và gửi lại mail                            |
| POST              | /auth/verify-email, forgot-password, reset-password | Công khai              | Mã trong link gửi qua mail; sai hoặc hết hạn trả 400 `LINK_INVALID`                                                                           |
| POST              | /auth/login/code                                    | Công khai, sau `login` | Bước hai khi `login` trả `needsCode: true`: mã 6 số hoặc mã dự phòng. Sai trả 400 `MFA_CODE_INVALID`, hết hạn trả 400 `MFA_EXPIRED`           |
| GET               | /auth/mfa                                           | Đăng nhập              | Đã bật chưa, có bắt buộc không                                                                                                                |
| POST              | /auth/mfa/setup, confirm, disable, backup-codes     | Đăng nhập              | Bật, tắt xác thực hai lớp. Hỏi lại mật khẩu nếu tài khoản có                                                                                  |
| GET, POST         | /auth/passkeys                                      | Đăng nhập              | Xem passkey của mình; lưu passkey trình duyệt vừa tạo. Lỗi trả 400 `PASSKEY_FAILED`                                                           |
| POST              | /auth/passkeys/options                              | Đăng nhập              | Bắt đầu thêm passkey. Hỏi lại mật khẩu; không có mật khẩu thì phiên phải mở trong 1 giờ qua, nếu không trả 403 `LOGIN_AGAIN`                  |
| DELETE            | /auth/passkeys/:id                                  | Đăng nhập              | Xoá passkey của mình; của người khác trả 404                                                                                                  |
| POST              | /auth/login/passkey/options, /auth/login/passkey    | Công khai              | Đăng nhập bằng passkey, không hỏi mã hai lớp. Lỗi trả 401 `PASSKEY_FAILED`                                                                    |
| GET               | /auth/oauth/providers                               | Công khai              | Google, Apple nào đã có khoá                                                                                                                  |
| GET               | /auth/oauth/:provider                               | Công khai              | Chuyển trình duyệt sang Google, Apple; `locale` để quay về đúng ngôn ngữ. Gọi về `/callback`, xem 04                                          |
| GET               | /users/me                                           | Đăng nhập              |                                                                                                                                               |
| GET               | /users/me/export                                    | Đăng nhập              | Bản sao dữ liệu của chính mình, xem 04. Ghi AuditLog                                                                                          |
| GET               | /feature-flags                                      | Công khai, CDN 60 giây | Trạng thái các cờ dành cho web, ví dụ `{ "compareHomes": false }`                                                                             |
| GET               | /health                                             | Công khai              |                                                                                                                                               |

## Công ty đứng tên trang

Một trang web phục vụ một công ty môi giới. API lấy theo `SITE_BROKERAGE_ID`; để trống thì dùng công ty duy nhất trong database. Có nhiều công ty mà chưa cấu hình thì không đoán, để thông tin khách không gửi nhầm chỗ. Client không gửi được `brokerageId`.

## Toạ độ của nhà

Thêm nhà hoặc đổi địa chỉ thì API tự tìm toạ độ bằng US Census Geocoder (`GEOCODER_URL`, miễn phí, không cần khoá). Không tìm được thì trả `ADDRESS_NOT_LOCATED` và client gửi lại kèm `latitude`, `longitude` nhập tay.

## Báo nhân viên có tin mới

Có tin hỏi mua thì gửi email cho agent phụ trách; nhà không có agent đang hoạt động thì gửi các quản lý của công ty. Có yêu cầu bán nhà thì gửi các quản lý, không có quản lý thì gửi mọi agent. Email không có dữ liệu của khách. Gửi hỏng chỉ ghi log, khách vẫn gửi tin được.

## Làm mới trang công khai

Sau khi thêm, sửa, gỡ nhà hoặc sửa hồ sơ agent, API gọi `POST /api/revalidate` của web với `Authorization: Bearer <REVALIDATE_SECRET>`. Gọi lỗi không làm hỏng thao tác: trang tự cập nhật theo chu kỳ ISR (tối đa 5 phút).

## Quy ước

- Lỗi: `{ error: { code, message, details, requestId } }`, mã ở `packages/shared/src/errors.ts`.
- Danh sách cursor: `?cursor=&limit=` (tối đa 50), trả `{ data, meta: { nextCursor, limit } }`. Ngoại lệ: `/listings/sitemap` chia lô theo số trang, vì sitemap con phải mở được mà không cần đọc lô trước.
- Mọi response khai báo bằng `@ApiZodResponse(schema)`.
