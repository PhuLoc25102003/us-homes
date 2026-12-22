# Bảo mật

## Phiên

- Refresh token xoay vòng, lưu hash, theo `familyId` (phát hiện dùng lại → thu hồi cả họ).
- Access token ngắn hạn trong cookie `httpOnly` để Server Component đọc được; JS không giữ token.
- Request thay đổi dữ liệu bằng cookie phải có header `Origin` thuộc `CORS_ORIGINS` (chống CSRF).
- Đăng nhập sai nhiều lần khoá tạm tài khoản; so sánh mật khẩu chống timing.

## Phân quyền

`AuthGuard` mặc định chặn mọi route. `@Public()` mở route. `@Roles` và `@CheckOwnership` cho vai trò và quyền sở hữu, kèm `brokerageId` để tách tenant. Mỗi route có test "B không đọc được của A".

| Việc                | AGENT              | BROKER_ADMIN | ADMIN      |
| ------------------- | ------------------ | ------------ | ---------- |
| Xem nhà để quản lý  | Cả công ty         | Cả công ty   | Mọi nhà    |
| Sửa, gỡ nhà         | Nhà mình đứng tên  | Cả công ty   | Mọi nhà    |
| Đọc khách hỏi mua   | Khách gửi cho mình | Cả công ty   | Không được |
| Đọc yêu cầu bán nhà | Cả công ty         | Cả công ty   | Không được |

Mỗi lần đọc hộp thư ghi `AuditLog`. ADMIN là hỗ trợ kỹ thuật nên không đọc thông tin cá nhân của khách. Nhà không tồn tại trả 404 cho mọi vai trò.

Cookie phiên ngắn hạn hết khi đang ở `/account` thì trình duyệt tự gia hạn, không được mới chuyển sang `/login`. Trang đăng ký gửi `register` rồi `login` ngay; email đã dùng chỉ hiện câu trung tính, không khẳng định có tài khoản. Đăng xuất ở `/account` tải lại hẳn trang để dữ liệu khách rời bộ nhớ.

### Google và Apple

Đăng nhập ngoài dùng `openid-client`, kiểm `state`, `nonce` và PKCE (Apple không hỗ trợ PKCE). Lượt đăng nhập nằm trong cookie `httpOnly` 10 phút, dùng một lần. Cookie của Apple là `SameSite=None; Secure` vì Apple gọi về bằng POST từ trang của họ. Lỗi đưa về `/login?error=<mã>`; địa chỉ quay về chỉ lấy từ `CORS_ORIGINS`.

- Nhận người dùng theo `subject`, không theo email.
- Email phải được Google hoặc Apple xác minh.
- Email đã có tài khoản mật khẩu thì **không tự nối**: email đó chưa từng được xác minh, người khác có thể đã đăng ký trước để chờ chủ thật. Người dùng được mời đăng nhập bằng mật khẩu.
- Tài khoản tạo theo cách này luôn là `BUYER`.

## CSP

Trang công khai: CSP trong `next.config.ts` (cho `unsafe-inline` để vẫn tĩnh). `/account`, `/login` và `/signup`: `src/proxy.ts` đặt CSP nonce + `strict-dynamic`, cho phép thêm đúng một đoạn script chọn sáng tối bằng mã băm (`lib/theme.ts`). Xem ADR 0006.

## Pháp lý (cần luật sư duyệt trước khi ra mắt)

- TCPA: lead có SĐT và mọi yêu cầu bán nhà phải có checkbox đồng ý, lưu nguyên văn, thời điểm, IP do server ghi.
- CCPA/CPRA: trang "Do Not Sell or Share" và tôn trọng Global Privacy Control (chưa làm).
- Fair Housing: không dùng từ phân biệt trong mô tả listing (web nhắc khi viết, không chặn).
- IDX: hiển thị nguồn và môi giới niêm yết (đã có ở trang chi tiết).

## Chống lạm dụng

Rate limit (throttler, lưu ở Redis qua Upstash REST khi có), Turnstile cho `/leads`, `/seller-requests` và đăng ký, giới hạn kích thước body, API công khai giới hạn `limit` 50.

Turnstile bật khi có `TURNSTILE_SECRET` (API) và `NEXT_PUBLIC_TURNSTILE_SITE_KEY` (web), đặt cả hai hoặc không đặt. Form chỉ tải script của Cloudflare khi khách bắt đầu điền. Cloudflare lỗi thì API từ chối, không cho qua.

## Dữ liệu cá nhân

`GET /users/me/export` trả bản sao dữ liệu của chính người đang đăng nhập và ghi `AuditLog`. Không có trong file:

- Hash mật khẩu, hash token, mã tài khoản Google và Apple.
- Tin đã gửi qua form công khai. Email tài khoản chưa được xác minh, nên tìm theo email thì người đăng ký bằng email của người khác sẽ đọc được tin của họ.
- Dữ liệu công việc của agent (nhà, khách hỏi mua): thuộc công ty, có thông tin của người khác.
