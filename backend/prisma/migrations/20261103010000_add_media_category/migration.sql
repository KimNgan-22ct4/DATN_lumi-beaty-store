-- Danh mục riêng cho ảnh chưa gắn sản phẩm; không có danh mục thì ảnh nằm ở mục "Khác"
ALTER TABLE "media_assets" ADD COLUMN "category_id" BIGINT;
CREATE INDEX "media_assets_category_id_idx" ON "media_assets"("category_id");
ALTER TABLE "media_assets" ADD CONSTRAINT "media_assets_category_id_fkey"
  FOREIGN KEY ("category_id") REFERENCES "categories"("id") ON DELETE SET NULL ON UPDATE CASCADE;
