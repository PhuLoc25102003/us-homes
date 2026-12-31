# us-homes

Khung sườn web mua bán nhà ở Mỹ: tìm kiếm có bộ lọc và bản đồ, trang chi tiết tối ưu SEO, lưu nhà, gửi lead cho agent, 7 ngôn ngữ (tiếng Anh là mặc định).

## Chạy thử

```bash
nvm use 24            # hoặc dùng Node 24
npm install
cp .env.example .env
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env
npm run db:up
npm run prisma:deploy -w @homes/api
npm run prisma:seed -w @homes/api
npm run dev
```

Web `http://localhost:3000`, API `http://localhost:4000/api/v1`, tài liệu API `http://localhost:4000/api/docs`.
Tài khoản demo sau khi seed: `buyer@example.com`, `agent@example.com`, `manager@example.com` (quản lý công ty) hoặc `admin@example.com` (hỗ trợ hệ thống), mật khẩu `Password-12345!`. Mật khẩu này chỉ dùng ở máy local; database ở nơi khác phải đặt `SEED_PASSWORD`.

Tên làm việc là `homes`: đổi bằng cách tìm và thay `@homes` và `us-homes`.
Đọc `CLAUDE.md` rồi `docs/` trước khi làm tiếp; việc còn lại ở `docs/07-progress.md`.
