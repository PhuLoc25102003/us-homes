# Bảo mật

## Phiên

- Refresh token xoay vòng, lưu hash, theo `familyId` (phát hiện dùng lại → thu hồi cả họ).
- Access token ngắn hạn trong cookie `httpOnly` để Server Component đọc được; JS không giữ token.
- Request thay đổi dữ liệu bằng cookie phải có header `Origin` thuộc `CORS_ORIGINS` (chống CSRF).
- Đăng nhập sai nhiều lần khoá tạm tài khoản; so sánh mật khẩu chống timing.

## Phân quyền

`AuthGuard` mặc định chặn mọi route. `@Public()` mở route. `@Roles` và `@CheckOwnership` cho vai trò và quyền sở hữu, kèm `brokerageId` để tách tenant. Mỗi route có test "B không đọc được của A".

## CSP

Trang công khai: CSP trong `next.config.ts` (cho `unsafe-inline` để vẫn tĩnh). `/account` và `/login`: `src/proxy.ts` đặt CSP nonce + `strict-dynamic`. Xem ADR 0006.

## Pháp lý (cần luật sư duyệt trước khi ra mắt)

- TCPA: lead có SĐT và mọi yêu cầu bán nhà phải có checkbox đồng ý, lưu nguyên văn, thời điểm, IP do server ghi.
- CCPA/CPRA: trang "Do Not Sell or Share" và tôn trọng Global Privacy Control (chưa làm).
- Fair Housing: không dùng từ phân biệt trong mô tả listing (bộ lọc chưa làm).
- IDX: hiển thị nguồn và môi giới niêm yết (đã có ở trang chi tiết).

## Chống lạm dụng

Rate limit (throttler, lưu ở Redis qua Upstash REST khi có), Turnstile cho `/leads`, `/seller-requests` và đăng ký (widget chưa nối), giới hạn kích thước body, API công khai giới hạn `limit` 50.
