-- Kho ảnh: bảng media_assets và liên kết tùy chọn từ product_images (giữ nguyên cột path nên trang bán hàng không đổi)
CREATE TABLE "media_assets" (
  "id" BIGSERIAL NOT NULL,
  "path" TEXT NOT NULL,
  "thumb_path" TEXT,
  "file_name" TEXT,
  "mime_type" VARCHAR(50),
  "size_bytes" INTEGER,
  "width" INTEGER,
  "height" INTEGER,
  "hash" VARCHAR(64),
  "alt" TEXT,
  "uploaded_by" BIGINT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "media_assets_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "media_assets_path_key" ON "media_assets"("path");
CREATE INDEX "media_assets_hash_idx" ON "media_assets"("hash");
CREATE INDEX "media_assets_created_at_idx" ON "media_assets"("created_at");

ALTER TABLE "media_assets" ADD CONSTRAINT "media_assets_uploaded_by_fkey"
  FOREIGN KEY ("uploaded_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "product_images" ADD COLUMN "media_id" BIGINT;
CREATE INDEX "product_images_media_id_idx" ON "product_images"("media_id");
ALTER TABLE "product_images" ADD CONSTRAINT "product_images_media_id_fkey"
  FOREIGN KEY ("media_id") REFERENCES "media_assets"("id") ON DELETE SET NULL ON UPDATE CASCADE;
