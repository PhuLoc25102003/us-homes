# Cơ sở dữ liệu

PostgreSQL 17 + PostGIS (`postgis/postgis:17-3.5`). Prisma 7 với driver adapter `pg`.

## Phân loại dữ liệu

| Loại      | Bảng                        | Quy tắc                                                             |
| --------- | --------------------------- | ------------------------------------------------------------------- |
| Công khai | `Listing`, `ListingPhoto`   | Cache được, trả qua endpoint `@Public()`.                           |
| Cá nhân   | `User`, `Lead`, `SavedHome` | Không log, không trả ngoài chủ sở hữu hoặc brokerage.               |
| Nhạy cảm  | (chưa có)                   | Không lưu SSN, số thẻ, số tài khoản. Dùng bên thứ ba có chứng nhận. |

`AuditLog` chỉ thêm, không sửa, không xoá.

`ListingPhoto.light` (`day`, `night`, có thể trống) đánh dấu ảnh ngày và đêm chụp cùng một góc. Nhà đang bán mới nhất có đủ hai ảnh được lên đầu trang chủ.

## PostGIS

Migration đầu tạo `CREATE EXTENSION postgis` và index GiST trên biểu thức `geography(Point)` từ `latitude/longitude`. Truy vấn theo khung bản đồ (`/listings/map`) dùng `$queryRaw` trong `ListingsRepository` vì Prisma không biết kiểu này.

## Quy tắc migration

- Chỉ thêm. Đổi tên hoặc xoá cột chia hai lần deploy.
- Tạo bằng `npm run db:migrate -- --name ten` rồi đọc SQL trước khi commit.
- Index mới trên bảng lớn tạo `CONCURRENTLY` trong migration riêng.
