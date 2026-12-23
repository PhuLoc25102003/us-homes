# CSP nonce chỉ cho trang đăng nhập

Trạng thái: chấp nhận.

## Bối cảnh

CSP chặt cần nonce, nhưng nonce buộc render động và mất cache CDN của trang công khai.

## Quyết định

Trang công khai dùng CSP có `unsafe-inline` cho script, vẫn tĩnh. `/account` và `/login` (không cần SEO) nhận CSP nonce + `strict-dynamic` từ `src/proxy.ts`.

CSP đi theo lần tải trang: chuyển trang bằng `next/link` giữ CSP của trang cũ. Vì vậy hộp đăng nhập trên trang công khai chỉ hỏi email, rồi tải hẳn `/login` hoặc `/signup` để nhập mã hoặc mật khẩu. Không đặt ô mật khẩu vào trang công khai.

Trang có nonce còn cho phép một đoạn script cố định (chọn sáng, tối trước khi vẽ) bằng mã băm SHA-256. Không thêm mã băm vào CSP của trang công khai: trình duyệt thấy mã băm sẽ bỏ qua `unsafe-inline`.
