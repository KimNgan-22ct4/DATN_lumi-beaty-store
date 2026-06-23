"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { bannerSchema } from "@/lib/validation";

export type BannerResult =
  | { ok: true; bannerId: bigint; message?: string }
  | { ok: false; message: string };

/* ── Create ─────────────────────────────────────────────────────────── */

export async function createBannerAction(
  _prevState: unknown,
  formData: FormData,
): Promise<BannerResult> {
  await requireAdmin();

  const parsed = bannerSchema.safeParse({
    title: formData.get("title") ?? "",
    subtitle: formData.get("subtitle") ?? "",
    image: formData.get("image") ?? "",
    link: formData.get("link") ?? "",
    ctaText: formData.get("ctaText") ?? "",
    location: formData.get("location") ?? "hero",
    sortOrder: formData.get("sortOrder") ?? "0",
    startsAt: formData.get("startsAt") ?? "",
    endsAt: formData.get("endsAt") ?? "",
    isActive: formData.get("isActive") ?? "1",
  });

  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0].message };
  }

  const data = parsed.data;

  try {
    const banner = await prisma.banner.create({
      data: {
        title: data.title || "",
        subtitle: data.subtitle || null,
        image: data.image,
        link: data.link || null,
        ctaText: data.ctaText || null,
        location: data.location,
        sortOrder: parseInt(data.sortOrder, 10) || 0,
        startsAt: data.startsAt ? new Date(data.startsAt) : null,
        endsAt: data.endsAt ? new Date(data.endsAt) : null,
        isActive: data.isActive === "1",
      },
    });

    revalidatePath("/admin/banners");
    return { ok: true, bannerId: banner.id };
  } catch (err) {
    console.error("[createBannerAction]", err);
    return { ok: false, message: "Không thể tạo banner." };
  }
}

/* ── Update ────────────────────────────────────────────────────────── */

export async function updateBannerAction(
  _prevState: unknown,
  formData: FormData,
): Promise<BannerResult> {
  await requireAdmin();

  const bannerIdRaw = String(formData.get("bannerId") ?? "");
  if (!bannerIdRaw) return { ok: false, message: "ID không hợp lệ." };

  const bannerId = BigInt(bannerIdRaw);

  const parsed = bannerSchema.safeParse({
    title: formData.get("title") ?? "",
    subtitle: formData.get("subtitle") ?? "",
    image: formData.get("image") ?? "",
    link: formData.get("link") ?? "",
    ctaText: formData.get("ctaText") ?? "",
    location: formData.get("location") ?? "hero",
    sortOrder: formData.get("sortOrder") ?? "0",
    startsAt: formData.get("startsAt") ?? "",
    endsAt: formData.get("endsAt") ?? "",
    isActive: formData.get("isActive") ?? "1",
  });

  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0].message };
  }

  const data = parsed.data;

  try {
    await prisma.banner.update({
      where: { id: bannerId },
      data: {
        title: data.title || "",
        subtitle: data.subtitle || null,
        image: data.image,
        link: data.link || null,
        ctaText: data.ctaText || null,
        location: data.location,
        sortOrder: parseInt(data.sortOrder, 10) || 0,
        startsAt: data.startsAt ? new Date(data.startsAt) : null,
        endsAt: data.endsAt ? new Date(data.endsAt) : null,
        isActive: data.isActive === "1",
      },
    });

    revalidatePath("/admin/banners");
    revalidatePath(`/admin/banners/${bannerId}`);
    revalidatePath("/");
    return { ok: true, bannerId, message: "Banner đã được cập nhật." };
  } catch (err) {
    console.error("[updateBannerAction]", err);
    return { ok: false, message: "Không thể cập nhật banner." };
  }
}

/* ── Delete ─────────────────────────────────────────────────────────── */

export async function deleteBannerAction(
  _prevState: unknown,
  formData: FormData,
): Promise<BannerResult> {
  await requireAdmin();

  const bannerIdRaw = String(formData.get("bannerId") ?? "");
  if (!bannerIdRaw) return { ok: false, message: "ID không hợp lệ." };

  const bannerId = BigInt(bannerIdRaw);

  try {
    await prisma.banner.delete({ where: { id: bannerId } });
  } catch {
    return { ok: false, message: "Không thể xóa banner." };
  }

  revalidatePath("/admin/banners");
  revalidatePath("/");
  return { ok: true, bannerId: BigInt(0) };
}
