-- AlterTable
ALTER TABLE "addresses" ALTER COLUMN "label" SET DATA TYPE TEXT,
ALTER COLUMN "first_name" SET DATA TYPE TEXT,
ALTER COLUMN "last_name" SET DATA TYPE TEXT,
ALTER COLUMN "company" SET DATA TYPE TEXT,
ALTER COLUMN "email" SET DATA TYPE TEXT,
ALTER COLUMN "state" SET DATA TYPE TEXT,
ALTER COLUMN "city" SET DATA TYPE TEXT,
ALTER COLUMN "postal_code" SET DATA TYPE TEXT,
ALTER COLUMN "address_line_1" SET DATA TYPE TEXT,
ALTER COLUMN "address_line_2" SET DATA TYPE TEXT;

-- AlterTable
ALTER TABLE "cart_items" ALTER COLUMN "product_name" SET DATA TYPE TEXT,
ALTER COLUMN "variant_name" SET DATA TYPE TEXT,
ALTER COLUMN "sku" SET DATA TYPE TEXT;

-- AlterTable
ALTER TABLE "carts" ALTER COLUMN "coupon_code" SET DATA TYPE TEXT;

-- AlterTable
ALTER TABLE "categories" ALTER COLUMN "name" SET DATA TYPE TEXT,
ALTER COLUMN "slug" SET DATA TYPE TEXT,
ALTER COLUMN "legacy_source" SET DATA TYPE TEXT;

-- AlterTable
ALTER TABLE "coupons" ALTER COLUMN "code" SET DATA TYPE TEXT,
ALTER COLUMN "name" SET DATA TYPE TEXT;

-- AlterTable
ALTER TABLE "order_items" ALTER COLUMN "product_name" SET DATA TYPE TEXT,
ALTER COLUMN "variant_name" SET DATA TYPE TEXT,
ALTER COLUMN "sku" SET DATA TYPE TEXT;

-- AlterTable
ALTER TABLE "orders" ALTER COLUMN "order_number" SET DATA TYPE TEXT,
ALTER COLUMN "coupon_code" SET DATA TYPE TEXT,
ALTER COLUMN "customer_email" SET DATA TYPE TEXT,
ALTER COLUMN "payment_method" SET DATA TYPE TEXT,
ALTER COLUMN "payment_method_label" SET DATA TYPE TEXT,
ALTER COLUMN "shipping_method" SET DATA TYPE TEXT,
ALTER COLUMN "shipping_method_label" SET DATA TYPE TEXT,
ALTER COLUMN "legacy_source" SET DATA TYPE TEXT;

-- AlterTable
ALTER TABLE "pages" ALTER COLUMN "title" SET DATA TYPE TEXT,
ALTER COLUMN "slug" SET DATA TYPE TEXT,
ALTER COLUMN "template" SET DATA TYPE TEXT,
ALTER COLUMN "meta_title" SET DATA TYPE TEXT,
ALTER COLUMN "legacy_source" SET DATA TYPE TEXT;

-- AlterTable
ALTER TABLE "posts" ALTER COLUMN "title" SET DATA TYPE TEXT,
ALTER COLUMN "slug" SET DATA TYPE TEXT,
ALTER COLUMN "meta_title" SET DATA TYPE TEXT,
ALTER COLUMN "legacy_source" SET DATA TYPE TEXT;

-- AlterTable
ALTER TABLE "product_images" ALTER COLUMN "disk" SET DATA TYPE TEXT,
ALTER COLUMN "path" SET DATA TYPE TEXT,
ALTER COLUMN "alt" SET DATA TYPE TEXT,
ALTER COLUMN "legacy_source" SET DATA TYPE TEXT;

-- AlterTable
ALTER TABLE "product_variants" ALTER COLUMN "title" SET DATA TYPE TEXT,
ALTER COLUMN "sku" SET DATA TYPE TEXT;

-- AlterTable
ALTER TABLE "products" ALTER COLUMN "name" SET DATA TYPE TEXT,
ALTER COLUMN "slug" SET DATA TYPE TEXT,
ALTER COLUMN "sku" SET DATA TYPE TEXT,
ALTER COLUMN "meta_title" SET DATA TYPE TEXT,
ALTER COLUMN "legacy_source" SET DATA TYPE TEXT;

-- AlterTable
ALTER TABLE "settings" ALTER COLUMN "group" SET DATA TYPE TEXT,
ALTER COLUMN "key" SET DATA TYPE TEXT;

-- AlterTable
ALTER TABLE "tags" ALTER COLUMN "name" SET DATA TYPE TEXT,
ALTER COLUMN "slug" SET DATA TYPE TEXT,
ALTER COLUMN "legacy_source" SET DATA TYPE TEXT;

-- AlterTable
ALTER TABLE "users" ALTER COLUMN "name" SET DATA TYPE TEXT,
ALTER COLUMN "email" SET DATA TYPE TEXT,
ALTER COLUMN "legacy_source" SET DATA TYPE TEXT,
ALTER COLUMN "password" SET DATA TYPE TEXT;

-- CreateTable
CREATE TABLE "coupon_usages" (
    "id" BIGSERIAL NOT NULL,
    "coupon_id" BIGINT NOT NULL,
    "user_id" BIGINT,
    "order_id" BIGINT,
    "used_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "coupon_usages_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "coupon_usages_coupon_id_idx" ON "coupon_usages"("coupon_id");

-- CreateIndex
CREATE INDEX "coupon_usages_user_id_coupon_id_idx" ON "coupon_usages"("user_id", "coupon_id");

-- CreateIndex
CREATE INDEX "coupon_usages_order_id_idx" ON "coupon_usages"("order_id");

-- AddForeignKey
ALTER TABLE "coupon_usages" ADD CONSTRAINT "coupon_usages_coupon_id_fkey" FOREIGN KEY ("coupon_id") REFERENCES "coupons"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "coupon_usages" ADD CONSTRAINT "coupon_usages_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "coupon_usages" ADD CONSTRAINT "coupon_usages_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE SET NULL ON UPDATE CASCADE;

