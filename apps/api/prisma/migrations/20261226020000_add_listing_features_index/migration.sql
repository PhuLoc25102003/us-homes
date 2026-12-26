-- CreateIndex
CREATE INDEX "Listing_features_idx" ON "Listing" USING GIN ("features");
