# Tổng quan

## Mục tiêu

Người mua nhà ở Mỹ tìm nhà theo thành phố, giá, số phòng; xem ảnh, ước tính trả góp; lưu nhà; gửi tin cho agent. Agent và môi giới quản lý listing và lead của công ty mình.

## Phạm vi khung sườn

- Có: tìm kiếm cursor + bộ lọc trên URL, trang chi tiết (canonical, JSON-LD, breadcrumb), trang khu vực theo thành phố và ZIP, lưu nhà, lead có bằng chứng đồng ý TCPA, đăng nhập, 7 ngôn ngữ (Anh mặc định, Tây Ban Nha, Trung, Tagalog, Việt, Ả Rập, Hàn), sitemap, robots.
- Chưa có: xem `docs/07-progress.md`.

## Vai trò

`BUYER`, `AGENT`, `BROKER_ADMIN`, `ADMIN`. Dữ liệu nghiệp vụ gắn `brokerageId` để tách giữa các công ty môi giới.

## Nguyên tắc

1. SEO là tính năng chính: trang công khai tĩnh hoặc ISR, một nhà một URL, dữ liệu có cấu trúc.
2. Hợp đồng API sinh tự động từ code, không viết tay kiểu ở web.
3. Dữ liệu cá nhân phân loại rõ (`docs/02-database.md`), không lưu dữ liệu tài chính nhạy cảm.
