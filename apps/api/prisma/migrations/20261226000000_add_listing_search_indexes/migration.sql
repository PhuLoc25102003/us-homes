-- Tìm từ trong mô tả bằng `ILIKE '%từ%'` mà không đọc cả bảng.
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- CreateIndex
CREATE INDEX "Listing_description_idx" ON "Listing" USING GIN ("description" gin_trgm_ops);

-- CreateIndex
CREATE INDEX "Listing_status_priceUsd_id_idx" ON "Listing"("status", "priceUsd", "id");

-- Đếm nhà và lấy căn mới nhất của từng thành phố chỉ bằng index. Prisma không khai báo được kiểu này;
-- điều kiện phải khớp `ListingsRepository.activeCities`, đổi một bên phải đổi bên kia.
CREATE INDEX "Listing_active_city_idx" ON "Listing"("state", "city", "listedAt" DESC, "id" DESC)
  INCLUDE ("priceUsd", "longitude")
  WHERE "status" = 'active' AND "deletedAt" IS NULL;
