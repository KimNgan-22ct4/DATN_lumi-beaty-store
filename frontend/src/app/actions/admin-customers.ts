"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";

export type AdminCustomerResult =
  | { ok: true; message: string }
  | { ok: false; message: string };

const ROLES = new Set(["customer", "admin"]);

export async function updateCustomerAction(
  _prevState: unknown,
  formData: FormData,
): Promise<AdminCustomerResult> {
  await requireAdmin();

  const customerIdRaw = String(formData.get("customerId") ?? "");
  const name = String(formData.get("name") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const phone = String(formData.get("phone") ?? "").trim();
  const role = String(formData.get("role") ?? "customer").trim().toLowerCase();
  const isActive = formData.get("isActive") === "1";

  if (!customerIdRaw) return { ok: false, message: "ID khách hàng không hợp lệ." };
  if (name.length < 2) return { ok: false, message: "Tên khách hàng phải có ít nhất 2 ký tự." };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, message: "Email không hợp lệ." };
  if (!ROLES.has(role)) return { ok: false, message: "Vai trò không hợp lệ." };

  const customerId = BigInt(customerIdRaw);
  const duplicated = await prisma.user.findFirst({
    where: { email, id: { not: customerId } },
    select: { id: true },
  });
  if (duplicated) return { ok: false, message: "Email này đã được sử dụng bởi tài khoản khác." };

  try {
    await prisma.user.update({
      where: { id: customerId },
      data: {
        name,
        email,
        phone: phone || null,
        role,
        isActive,
        updatedAt: new Date(),
      },
    });
  } catch {
    return { ok: false, message: "Không thể cập nhật khách hàng. Vui lòng thử lại." };
  }

  revalidatePath("/admin/customers");
  revalidatePath(`/admin/customers/${customerId}`);
  return { ok: true, message: "Đã cập nhật thông tin khách hàng." };
}

export async function deleteCustomerAction(formData: FormData) {
  await requireAdmin();

  const customerIdRaw = String(formData.get("customerId") ?? "");
  if (!customerIdRaw) redirect("/admin/customers?error=invalid");

  const customerId = BigInt(customerIdRaw);
  const customer = await prisma.user.findUnique({
    where: { id: customerId },
    select: { id: true, role: true },
  });

  if (!customer || customer.role === "admin") {
    redirect("/admin/customers?error=cannot-delete");
  }

  try {
    await prisma.$transaction(async (tx) => {
      const carts = await tx.cart.findMany({
        where: { userId: customerId },
        select: { id: true },
      });
      const cartIds = carts.map((cart) => cart.id);
      if (cartIds.length) {
        await tx.cartItem.deleteMany({ where: { cartId: { in: cartIds } } });
        await tx.cart.deleteMany({ where: { id: { in: cartIds } } });
      }

      const wishlists = await tx.wishlist.findMany({
        where: { userId: customerId },
        select: { id: true },
      });
      const wishlistIds = wishlists.map((wishlist) => wishlist.id);
      if (wishlistIds.length) {
        await tx.wishlistItem.deleteMany({ where: { wishlistId: { in: wishlistIds } } });
        await tx.wishlist.deleteMany({ where: { id: { in: wishlistIds } } });
      }

      await tx.address.deleteMany({ where: { userId: customerId } });
      await tx.review.deleteMany({ where: { userId: customerId } });
      await tx.emailVerificationToken.deleteMany({ where: { userId: customerId } });
      await tx.passwordResetToken.deleteMany({ where: { userId: customerId } });
      await tx.couponUsage.updateMany({ where: { userId: customerId }, data: { userId: null } });
      await tx.order.updateMany({ where: { userId: customerId }, data: { userId: null } });
      await tx.post.updateMany({ where: { authorId: customerId }, data: { authorId: null } });
      await tx.user.delete({ where: { id: customerId } });
    });
  } catch {
    redirect("/admin/customers?error=delete-failed");
  }

  revalidatePath("/admin/customers");
  redirect("/admin/customers?deleted=1");
}
