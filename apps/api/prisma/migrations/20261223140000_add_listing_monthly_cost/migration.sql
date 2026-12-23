-- Tiền trả mỗi tháng, để lọc bằng index. Cùng công thức với `packages/shared/src/lib/mortgage.ts`:
-- vay 30 năm lãi 6,75%, thuế 1,1% khi tin không ghi, bảo hiểm nhà 0,6%, bảo hiểm khoản vay 0,5%.
ALTER TABLE "Listing"
  ADD COLUMN "monthlyUpkeepUsd" DOUBLE PRECISION GENERATED ALWAYS AS (
  (
    COALESCE("propertyTaxYearlyUsd"::float8, "priceUsd" * 0.011::float8) / 12
    + CASE WHEN "type" = 'land' THEN 0 ELSE "priceUsd" * 0.006::float8 / 12 END
    + COALESCE("hoaMonthlyUsd", 0)
  )
  ) STORED,
  ADD COLUMN "monthlyDefaultDownUsd" DOUBLE PRECISION GENERATED ALWAYS AS (
  "priceUsd" * 0.005188784772545725::float8 + (
    COALESCE("propertyTaxYearlyUsd"::float8, "priceUsd" * 0.011::float8) / 12
    + CASE WHEN "type" = 'land' THEN 0 ELSE "priceUsd" * 0.006::float8 / 12 END
    + COALESCE("hoaMonthlyUsd", 0)
  )
  ) STORED,
  ADD COLUMN "monthlyNoDownUsd" DOUBLE PRECISION GENERATED ALWAYS AS (
  "priceUsd" * 0.006485980965682156::float8 + (
    COALESCE("propertyTaxYearlyUsd"::float8, "priceUsd" * 0.011::float8) / 12
    + CASE WHEN "type" = 'land' THEN 0 ELSE "priceUsd" * 0.006::float8 / 12 END
    + COALESCE("hoaMonthlyUsd", 0)
  )
  ) STORED,
  ADD COLUMN "monthlyNoDownPmiUsd" DOUBLE PRECISION GENERATED ALWAYS AS (
  "priceUsd" * 0.006902647632348823::float8 + (
    COALESCE("propertyTaxYearlyUsd"::float8, "priceUsd" * 0.011::float8) / 12
    + CASE WHEN "type" = 'land' THEN 0 ELSE "priceUsd" * 0.006::float8 / 12 END
    + COALESCE("hoaMonthlyUsd", 0)
  )
  ) STORED;

-- CreateIndex
CREATE INDEX "Listing_status_monthlyDefaultDownUsd_idx" ON "Listing"("status", "monthlyDefaultDownUsd");
