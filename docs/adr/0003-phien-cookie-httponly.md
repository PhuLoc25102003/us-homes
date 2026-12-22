# Phiên bằng cookie httpOnly

Trạng thái: đã thay bằng ADR 0008.

## Bối cảnh

Server Component cần biết người dùng để render và redirect không nháy; token trong JS dễ lộ qua XSS.

## Quyết định

Refresh cookie `httpOnly` + access token ngắn hạn cũng là cookie `httpOnly`. CSRF chặn bằng kiểm tra `Origin`. Browser tự refresh khi 401.
