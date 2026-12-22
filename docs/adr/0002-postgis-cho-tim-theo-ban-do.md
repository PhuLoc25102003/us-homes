# PostGIS cho tìm theo bản đồ

Trạng thái: chấp nhận.

## Bối cảnh

Tìm theo khung bản đồ cần chỉ mục không gian; B-tree trên lat/lon không đủ.

## Quyết định

Dùng PostGIS với index GiST trên biểu thức `geography(Point)`; truy vấn bbox bằng `$queryRaw`. Cần Postgres có PostGIS ở mọi môi trường (docker image `postgis/postgis`).
