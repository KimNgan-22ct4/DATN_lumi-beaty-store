"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { couponSchema } from "@/lib/validation";

export type CouponResult =
  | { ok: true; couponId: bigint; message?: string }
  | { ok: false; message: string };

/* ── Create coupon ─────────────────────────────────────────────────────── */

export async function createCouponAction(
  _prevState: unknown,
  formData: FormData,
): Promise<CouponResult> {
  await requireAdmin();

  const parsed = couponSchema.safeParse({
    code: formData.get("code") ?? "",
    name: formData.get("name") ?? "",
    description: formData.get("description") ?? "",
    type: formData.get("type") ?? "fixed",
    value: formData.get("value") ?? "0",
    minSubtotal: formData.get("minSubtotal") ?? "",
    maxDiscount: formData.get("maxDiscount") ?? "",
    usageLimit: formData.get("usageLimit") ?? "",
    usageLimitPerUser: formData.get("usageLimitPerUser") ?? "",
    startsAt: formData.get("startsAt") ?? "",
    endsAt: formData.get("endsAt") ?? "",
    isActive: formData.get("isActive") ?? "1",
  });

  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0].message };
  }

  const data = parsed.data;

  // Validate discount value
  const valueNum = parseFloat(data.value) || 0;
  if (valueNum <= 0) {
    return { ok: false, message: "Giá trị giảm phải lớn hơn 0." };
  }
  if (data.type === "percent" && valueNum > 100) {
    return { ok: false, message: "Phần trăm giảm không được vượt quá 100%." };
  }

  // Check duplicate code
  const existing = await prisma.coupon.findUnique({
    where: { code: data.code },
  });
  if (existing) {
    return { ok: false, message: `Mã "${data.code}" đã tồn tại.` };
  }

  // For percent type, store as percent * 100 (e.g., 10% -> 1000)
  const rawValue = parseFloat(data.value);
  const valueBigInt = data.type === "percent" ? BigInt(Math.round(rawValue * 100)) : BigInt(Math.round(rawValue));
  const minSubtotal = data.minSubtotal ? BigInt(Math.round(parseFloat(data.minSubtotal))) : null;
  const maxDiscount = data.maxDiscount ? BigInt(Math.round(parseFloat(data.maxDiscount))) : null;
  const usageLimit = data.usageLimit ? parseInt(data.usageLimit, 10) : null;
  const usageLimitPerUser = data.usageLimitPerUser ? parseInt(data.usageLimitPerUser, 10) : null;
  const startsAt = data.startsAt ? new Date(data.startsAt) : null;
  const endsAt = data.endsAt ? new Date(data.endsAt) : null;

  try {
    const coupon = await prisma.coupon.create({
      data: {
        code: data.code,
        name: data.name || null,
        description: data.description || null,
        type: data.type,
        value: valueBigInt,
        minSubtotal,
        maxDiscount,
        usageLimit,
        usageLimitPerUser,
        startsAt,
        endsAt,
        isActive: data.isActive === "1",
      },
    });

    revalidatePath("/admin/coupons");
    return { ok: true, couponId: coupon.id };
  } catch (err) {
    console.error("[createCouponAction]", err);
    return { ok: false, message: "Không thể tạo mã giảm giá." };
  }
}

/* ── Update coupon ─────────────────────────────────────────────────────── */

export async function updateCouponAction(
  _prevState: unknown,
  formData: FormData,
): Promise<CouponResult> {
  await requireAdmin();

  const couponIdRaw = String(formData.get("couponId") ?? "");
  if (!couponIdRaw) return { ok: false, message: "ID không hợp lệ." };

  const couponId = BigInt(couponIdRaw);

  const parsed = couponSchema.safeParse({
    code: formData.get("code") ?? "",
    name: formData.get("name") ?? "",
    description: formData.get("description") ?? "",
    type: formData.get("type") ?? "fixed",
    value: formData.get("value") ?? "0",
    minSubtotal: formData.get("minSubtotal") ?? "",
    maxDiscount: formData.get("maxDiscount") ?? "",
    usageLimit: formData.get("usageLimit") ?? "",
    usageLimitPerUser: formData.get("usageLimitPerUser") ?? "",
    startsAt: formData.get("startsAt") ?? "",
    endsAt: formData.get("endsAt") ?? "",
    isActive: formData.get("isActive") ?? "1",
  });

  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0].message };
  }

  const data = parsed.data;

  const valueNum = parseFloat(data.value) || 0;
  if (valueNum <= 0) {
    return { ok: false, message: "Giá trị giảm phải lớn hơn 0." };
  }
  if (data.type === "percent" && valueNum > 100) {
    return { ok: false, message: "Phần trăm giảm không được vượt quá 100%." };
  }

  // Check duplicate code (excluding self)
  const existing = await prisma.coupon.findFirst({
    where: { code: data.code, id: { not: couponId } },
  });
  if (existing) {
    return { ok: false, message: `Mã "${data.code}" đã tồn tại.` };
  }

  // For percent type, store as percent * 100 (e.g., 10% -> 1000)
  const rawValue = parseFloat(data.value);
  const valueBigInt = data.type === "percent" ? BigInt(Math.round(rawValue * 100)) : BigInt(Math.round(rawValue));
  const minSubtotal = data.minSubtotal ? BigInt(Math.round(parseFloat(data.minSubtotal))) : null;
  const maxDiscount = data.maxDiscount ? BigInt(Math.round(parseFloat(data.maxDiscount))) : null;
  const usageLimit = data.usageLimit ? parseInt(data.usageLimit, 10) : null;
  const usageLimitPerUser = data.usageLimitPerUser ? parseInt(data.usageLimitPerUser, 10) : null;
  const startsAt = data.startsAt ? new Date(data.startsAt) : null;
  const endsAt = data.endsAt ? new Date(data.endsAt) : null;

  try {
    await prisma.coupon.update({
      where: { id: couponId },
      data: {
        code: data.code,
        name: data.name || null,
        description: data.description || null,
        type: data.type,
        value: valueBigInt,
        minSubtotal,
        maxDiscount,
        usageLimit,
        usageLimitPerUser,
        startsAt,
        endsAt,
        isActive: data.isActive === "1",
      },
    });

    revalidatePath("/admin/coupons");
    revalidatePath(`/admin/coupons/${couponId}`);
    return { ok: true, couponId, message: "Mã giảm giá đã được cập nhật." };
  } catch (err) {
    console.error("[updateCouponAction]", err);
    return { ok: false, message: "Không thể cập nhật mã giảm giá." };
  }
}

/* ── Delete coupon ───────────────────────────────────────────────────── */

export async function deleteCouponAction(
  _prevState: unknown,
  formData: FormData,
): Promise<CouponResult> {
  await requireAdmin();

  const couponIdRaw = String(formData.get("couponId") ?? "");
  if (!couponIdRaw) return { ok: false, message: "ID không hợp lệ." };

  const couponId = BigInt(couponIdRaw);

  try {
    await prisma.coupon.delete({ where: { id: couponId } });
  } catch {
    return { ok: false, message: "Không thể xóa mã giảm giá." };
  }

  revalidatePath("/admin/coupons");
  return { ok: true, couponId: BigInt(0) };
}

/* ── Toggle active status ────────────────────────────────────────────── */

export async function toggleCouponAction(
  _prevState: unknown,
  formData: FormData,
): Promise<CouponResult> {
  await requireAdmin();

  const couponIdRaw = String(formData.get("couponId") ?? "");
  if (!couponIdRaw) return { ok: false, message: "ID không hợp lệ." };

  const couponId = BigInt(couponIdRaw);

  const coupon = await prisma.coupon.findUnique({
    where: { id: couponId },
    select: { id: true, isActive: true },
  });
  if (!coupon) return { ok: false, message: "Mã giảm giá không tồn tại." };

  try {
    await prisma.coupon.update({
      where: { id: couponId },
      data: { isActive: !coupon.isActive },
    });
  } catch {
    return { ok: false, message: "Không thể thay đổi trạng thái." };
  }

  revalidatePath("/admin/coupons");
  return { ok: true, couponId };
}
