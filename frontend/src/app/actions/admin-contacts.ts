"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";

export async function setContactStatusAction(formData: FormData) {
  await requireAdmin();
  const idRaw = String(formData.get("id") ?? "");
  const status = String(formData.get("status") ?? "");
  if (!/^\d+$/.test(idRaw) || !["new", "handled"].includes(status)) return;
  await prisma.contactMessage.update({
    where: { id: BigInt(idRaw) },
    data: { status, handledAt: status === "handled" ? new Date() : null },
  });
  revalidatePath("/admin/contacts");
}

export async function deleteContactAction(formData: FormData) {
  await requireAdmin();
  const idRaw = String(formData.get("id") ?? "");
  if (!/^\d+$/.test(idRaw)) return;
  await prisma.contactMessage.delete({ where: { id: BigInt(idRaw) } }).catch(() => undefined);
  revalidatePath("/admin/contacts");
}
