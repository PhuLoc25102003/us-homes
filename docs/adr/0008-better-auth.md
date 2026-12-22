# Dùng Better Auth cho đăng nhập

Trạng thái: chấp nhận, đã chuyển đổi (#35). Thay ADR 0003.

## Bối cảnh

Phiên đăng nhập hiện do dự án tự viết (ADR 0003) và chạy đúng. Sắp tới cần MFA, passkey, quên mật khẩu và xác minh email: tự viết tiếp là nhiều code nhạy cảm về bảo mật.

## Kết quả thử

Better Auth 1.7.31 (MIT) với Fastify và Postgres, trên database tạm (22/12/2026):

| Điều kiện                                                     | Kết quả                    |
| ------------------------------------------------------------- | -------------------------- |
| Mật khẩu băm argon2 hiện có đăng nhập được, không cần đặt lại | Đạt                        |
| Client không tự đặt được `role`                               | Đạt                        |
| Chặn `Origin` lạ (CSRF); cookie `httpOnly`                    | Đạt                        |
| Chặn dò mật khẩu sau 5 lần                                    | Đạt                        |
| TOTP: đăng ký, đòi mã khi đăng nhập, mã dự phòng              | Đạt                        |
| Quên mật khẩu: không lộ email, thu hồi phiên cũ               | Đạt                        |
| Thu hồi phiên có hiệu lực ngay                                | Đạt                        |
| Đăng ký email đã có không lộ là đã tồn tại                    | Chỉ khi bắt xác minh email |

Chưa thử: adapter Prisma 7 (đã thử bằng `pg`), và passkey trọn luồng.

## Quyết định

Chuyển sang Better Auth **trước khi** làm MFA, passkey, quên mật khẩu. Không viết thêm tính năng đăng nhập trên code hiện tại.

- Bắt buộc `requireEmailVerification: true`. Vì vậy cần hạ tầng gửi mail trước.
- Bảng mới chỉ thêm, chép `passwordHash` sang bảng `account`, xoá cột cũ ở lần deploy sau.
- `AuthGuard`, `@Roles`, `@CheckOwnership` và `brokerageId` giữ nguyên, chỉ đổi nguồn đọc phiên.
- Gắn handler vào Fastify trực tiếp. Gói `@thallesp/nestjs-better-auth` đòi Express nên không dùng.

## Hệ quả

Người dùng phải đăng nhập lại một lần khi chuyển đổi. Khi xong, ADR này thay ADR 0003.

## Bổ sung 22/12/2026: Google và Apple làm trước

Đăng nhập Google, Apple được thêm trên code phiên hiện tại, là ngoại lệ của quyết định trên. Hai cách này không cần hạ tầng gửi mail vì email đã được hãng xác minh, còn Better Auth đang phải chờ hạ tầng đó. Phần giao thức do `openid-client` lo, code của dự án chỉ nối tài khoản. Khi chuyển đổi, chép `OAuthAccount` sang bảng `account` của Better Auth; người dùng không phải nối lại.

## Bổ sung 22/12/2026: đã chuyển đổi

Khác với quyết định ban đầu ở ba điểm:

- **Không gắn handler vào Fastify.** Controller của dự án gọi `auth.api`, nên giữ được Turnstile, rate limit, dạng lỗi và OpenAPI, và không lộ các endpoint chưa dùng của thư viện.
- **Google, Apple vẫn dùng `openid-client`.** Luồng này đã có đủ test; Better Auth chỉ mở phiên sau khi xác thực xong.
- **Gửi mail qua SMTP** (Resend), không dùng SDK, để đổi nhà cung cấp chỉ bằng biến môi trường.

Migration `add_better_auth_tables` chép mật khẩu băm và liên kết Google, Apple sang `Account`. Tài khoản mật khẩu cũ phải xác minh email ở lần đăng nhập kế tiếp. Ai đăng ký trong lúc API cũ còn chạy sau migration thì chưa có dòng `Account`: dùng quên mật khẩu, hoặc chạy lại hai câu `INSERT` ở cuối file.

## Bổ sung 22/12/2026: passkey

Dùng plugin `@better-auth/passkey`, cũng chỉ gọi qua `auth.api`. Ba điểm thư viện không tự lo, dự án tự thêm: hỏi lại mật khẩu trước khi thêm, chặn tài khoản chưa xác nhận email, và báo qua mail. `freshAge` của Better Auth đặt bằng 0 vì `PasskeysService` tự kiểm tra; bật route nào của thư viện dựa vào `freshAge` thì phải xem lại chỗ này.
