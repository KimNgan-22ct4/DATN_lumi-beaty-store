"use server";

import { contactSchema } from "@/lib/validation";

export type ContactResult =
  | { ok: true; redirectTo: string }
  | { ok: false; message: string };

export async function contactAction(
  _prevState: unknown,
  formData: FormData,
): Promise<ContactResult> {
  const parsed = contactSchema.safeParse({
    phone: formData.get("phone") ?? "",
    message: formData.get("message") ?? "",
  });

  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0].message };
  }

  // Demo: no real email sending — integrate Resend / SMTP / API here.
  void parsed.data;

  return { ok: true, redirectTo: "/contact?sent=1" };
}
