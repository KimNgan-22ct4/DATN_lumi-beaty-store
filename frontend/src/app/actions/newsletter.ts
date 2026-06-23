"use server";

import { prisma } from "@/lib/prisma";

export type NewsletterState = {
  ok: boolean;
  message: string;
};

async function ensureNewsletterTable() {
  await prisma.$executeRaw`
    CREATE TABLE IF NOT EXISTS newsletter_subscribers (
      id BIGSERIAL PRIMARY KEY,
      email VARCHAR(255) UNIQUE NOT NULL,
      source VARCHAR(80) NOT NULL DEFAULT 'footer',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
}

export async function subscribeNewsletterAction(
  _prevState: NewsletterState,
  formData: FormData,
): Promise<NewsletterState> {
  const honeypot = String(formData.get("website") ?? "");
  if (honeypot) return { ok: true, message: "Cảm ơn bạn đã đăng ký nhận ưu đãi." };

  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { ok: false, message: "Email chưa hợp lệ, bạn kiểm tra lại nhé." };
  }

  await ensureNewsletterTable();

  await prisma.$executeRaw`
    INSERT INTO newsletter_subscribers (email, source, updated_at)
    VALUES (${email}, 'footer', NOW())
    ON CONFLICT (email) DO UPDATE SET updated_at = NOW()
  `;

  return { ok: true, message: "Đã đăng ký. Lumi sẽ gửi ưu đãi mới nhất cho bạn." };
}
