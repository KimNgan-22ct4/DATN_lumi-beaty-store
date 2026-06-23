-- Migration: 001_add_coupon_usages
-- Tạo bảng coupon_usages để tracking ai đã dùng mã giảm giá nào và bao nhiêu lần

CREATE TABLE IF NOT EXISTS coupon_usages (
  id         BIGSERIAL    PRIMARY KEY,
  coupon_id  BIGINT       NOT NULL REFERENCES coupons(id) ON DELETE CASCADE,
  user_id    BIGINT                REFERENCES users(id)   ON DELETE SET NULL,
  order_id   BIGINT                REFERENCES orders(id)  ON DELETE SET NULL,
  used_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_coupon_usages_coupon_id    ON coupon_usages (coupon_id);
CREATE INDEX IF NOT EXISTS idx_coupon_usages_user_coupon  ON coupon_usages (user_id, coupon_id);
CREATE INDEX IF NOT EXISTS idx_coupon_usages_order_id     ON coupon_usages (order_id);
