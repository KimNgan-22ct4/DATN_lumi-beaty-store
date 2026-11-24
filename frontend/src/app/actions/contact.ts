"use server";

import { prisma } from "@/lib/prisma";
import { sendEmail } from "@/lib/email";
import { contactSchema } from "@/lib/validation";

export type ContactResult =
  | { ok: true; message: string }
  | { ok: false; message: string };

/** Hộp thư nhận thông báo khi khách gửi lời nhắn ở trang Liên hệ */
const CONTACT_NOTIFY_EMAIL = process.env.CONTACT_NOTIFY_EMAIL ?? "support@lumibeauty.vn";

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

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

  const { phone, message } = parsed.data;

  // Lưu lời nhắn để quản trị viên xem lại trong mục Liên hệ của trang quản trị
  try {
    await prisma.contactMessage.create({ data: { phone, message } });
  } catch (err) {
    console.error("[contact] Không lưu được lời nhắn:", err);
    return { ok: false, message: "Chưa gửi được lời nhắn, bạn thử lại sau ít phút nhé." };
  }

  // Báo cho cửa hàng qua email; lỗi gửi email không làm hỏng việc lưu lời nhắn
  sendEmail({
    to: CONTACT_NOTIFY_EMAIL,
    subject: `Lumi Beauty - Lời nhắn liên hệ mới từ ${phone}`,
    text: `Số điện thoại: ${phone}\nNội dung: ${message || "(không có nội dung)"}`,
    html:
      `<p><strong>Số điện thoại:</strong> ${escapeHtml(phone)}</p>` +
      `<p><strong>Nội dung:</strong><br>${escapeHtml(message || "(không có nội dung)").replace(/\n/g, "<br>")}</p>`,
  }).catch((err) => console.error("[contact] Không gửi được email thông báo:", err));

  return { ok: true, message: "Cảm ơn bạn! Lumi Beauty đã nhận lời nhắn và sẽ gọi lại cho bạn sớm." };
}
