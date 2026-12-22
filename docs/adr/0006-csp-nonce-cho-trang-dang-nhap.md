# CSP nonce chỉ cho trang đăng nhập

Trạng thái: chấp nhận.

## Bối cảnh

CSP chặt cần nonce, nhưng nonce buộc render động và mất cache CDN của trang công khai.

## Quyết định

Trang công khai dùng CSP có `unsafe-inline` cho script, vẫn tĩnh. `/account` và `/login` (không cần SEO) nhận CSP nonce + `strict-dynamic` từ `src/proxy.ts`.
