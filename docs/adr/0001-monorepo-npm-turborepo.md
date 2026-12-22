# Monorepo npm workspaces + Turborepo

Trạng thái: chấp nhận.

## Bối cảnh

Web, API và shared dùng chung schema Zod và logic (mortgage, slug, JSON-LD); một lệnh chạy lint, test, build có cache.

## Quyết định

Chọn monorepo. Đổi lại: cài đặt lớn hơn, cần `turbo` để giữ thời gian CI thấp.
