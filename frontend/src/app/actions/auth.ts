"use server";

import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { clearSession, persistSession, readGuestToken } from "@/lib/auth";
import { mergeGuestCollectionsToUser } from "@/lib/commerce";
import { getBaseUrl } from "@/lib/env";
import { registerSchema, forgotPasswordSchema, resetPasswordSchema } from "@/lib/validation";
import { sendEmail, buildResetPasswordEmail, buildEmailVerificationEmail } from "@/lib/email";
import { checkRateLimit, rateLimitMessage } from "@/lib/rate-limit";

const RESET_TOKEN_EXPIRY_HOURS = 1;

function generateSecureToken(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * Chỉ nhận đường dẫn nội bộ ("/..."), chặn link ra trang ngoài ("//", "http...").
 * Khách hàng (không phải admin) mà link đích là /admin thì về trang chủ.
 */
function safeRedirectAfterLogin(target: string, role: string) {
  const isAdmin = role === "admin";
  const internal = target.startsWith("/") && !target.startsWith("//") && !target.startsWith("/\\");
  if (!internal || target.startsWith("/login") || target.startsWith("/register")) {
    return isAdmin ? "/admin" : "/";
  }
  if (!isAdmin && target.startsWith("/admin")) return "/";
  return target;
}

export async function loginAction(formData: FormData) {
  try {
    const email = String(formData.get("email") || "").trim().toLowerCase();
    const password = String(formData.get("password") || "");
    const redirectTo = String(formData.get("redirectTo") || "");

    if (!email || !password) {
      redirect(`/login?error=${encodeURIComponent("Vui lòng nhập email và mật khẩu.")}`);
    }

    // Rate limit: max 10 login attempts per email per 15 minutes
    const loginLimit = await checkRateLimit(`login:${email}`, 10, 15 * 60 * 1000);
    if (!loginLimit.allowed) {
      redirect(`/login?error=${encodeURIComponent(rateLimitMessage(loginLimit.retryAfterSeconds))}`);
    }

    const user = await prisma.user.findUnique({ where: { email } });
    if (!user || !user.isActive) {
      redirect(`/login?error=${encodeURIComponent("Tài khoản không hợp lệ.")}`);
    }

    const valid = await bcrypt.compare(password, user.password);
    if (!valid) {
      redirect(`/login?error=${encodeURIComponent("Email hoặc mật khẩu chưa đúng.")}`);
    }

    const guestToken = await readGuestToken();
    await mergeGuestCollectionsToUser(user.id, guestToken);

    await persistSession({
      userId: user.id.toString(),
      role: user.role,
      email: user.email,
      name: user.name,
    });

    // Chuyển trang theo vai trò: khách hàng luôn về giao diện mua sắm, không bao giờ vào /admin
    redirect(safeRedirectAfterLogin(redirectTo, user.role));
  } catch (error: any) {
    if (error && error.digest?.startsWith("NEXT_REDIRECT")) {
      throw error;
    }
    console.error("loginAction error:", error);
    const message = error instanceof Error ? error.message : "Đã xảy ra lỗi không xác định.";
    redirect(`/login?error=${encodeURIComponent(message)}`);
  }
}

export async function logoutAction() {
  await clearSession();
  redirect("/");
}

export type RegisterResult =
  | { ok: true; redirectTo: string }
  | { ok: false; field?: string; message: string };

export async function registerAction(
  _prevState: unknown,
  formData: FormData,
): Promise<RegisterResult> {
  const parsed = registerSchema.safeParse({
    name: formData.get("name") ?? "",
    email: formData.get("email") ?? "",
    phone: formData.get("phone") ?? "",
    password: formData.get("password") ?? "",
    confirmPassword: formData.get("confirmPassword") ?? "",
  });

  if (!parsed.success) {
    const err = parsed.error.issues[0];
    return { ok: false, field: err.path[0] as string, message: err.message };
  }

  // Rate limit: max 5 registrations per email per hour
  const regLimit = await checkRateLimit(`register:${String(formData.get("email") ?? "").trim().toLowerCase()}`, 5, 60 * 60 * 1000);
  if (!regLimit.allowed) {
    return { ok: false, message: rateLimitMessage(regLimit.retryAfterSeconds) };
  }

  const { name, email, phone, password } = parsed.data;

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    return { ok: false, field: "email", message: "Email này đã được đăng ký. Vui lòng đăng nhập." };
  }

  const hashed = await bcrypt.hash(password, 12);

  // Đăng ký tài khoản mới thì đăng xuất tài khoản đang đăng nhập trên trình duyệt này (vd. admin),
  // để sau đó khách đăng nhập bằng tài khoản mới và vào đúng giao diện người dùng.
  await clearSession();

  const user = await prisma.user.create({
    data: {
      name,
      email,
      phone: phone || null,
      password: hashed,
      role: "customer",
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
  });

  const guestToken = await readGuestToken();
  await mergeGuestCollectionsToUser(user.id, guestToken);

  sendVerificationEmail(user.id, user.email, user.name).catch((err) =>
    console.error("[registerAction] Failed to send verification email:", err),
  );

  return { ok: true, redirectTo: "/login?registered=1" };
}

export type ForgotPasswordResult =
  | { ok: true; message: string }
  | { ok: false; message: string };

/**
 * Initiate password reset.
 * Always returns ok:true to the client (no email enumeration).
 * Rate-limited: 3 requests per email per 15 minutes.
 */
export async function forgotPasswordAction(
  _prevState: unknown,
  formData: FormData,
): Promise<ForgotPasswordResult> {
  const parsed = forgotPasswordSchema.safeParse({
    email: formData.get("email") ?? "",
  });

  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0].message };
  }

  const { email } = parsed.data;

  const fpLimit = await checkRateLimit(`forgot:${email}`, 3, 15 * 60 * 1000);
  if (!fpLimit.allowed) {
    return { ok: false, message: rateLimitMessage(fpLimit.retryAfterSeconds) };
  }

  const user = await prisma.user.findUnique({ where: { email } });

  // Always return ok:true — do NOT reveal whether the account exists.
  if (!user) {
    return {
      ok: true,
      message: "Nếu tài khoản tồn tại, email hướng dẫn đặt lại mật khẩu đã được gửi.",
    };
  }

  await prisma.passwordResetToken.deleteMany({ where: { userId: user.id } });

  const token = generateSecureToken();
  const expiresAt = new Date(Date.now() + RESET_TOKEN_EXPIRY_HOURS * 60 * 60 * 1000);

  await prisma.passwordResetToken.create({
    data: {
      userId: user.id,
      token,
      expiresAt,
      createdAt: new Date(),
    },
  });

  const baseUrl = getBaseUrl();
  const resetUrl = `${baseUrl}/reset-password?token=${token}`;

  const { html, text } = buildResetPasswordEmail(resetUrl);
  await sendEmail({
    to: user.email,
    subject: "Lumi Beauty — Yêu cầu đặt lại mật khẩu",
    html,
    text,
  });

  return {
    ok: true,
    message: "Nếu tài khoản tồn tại, email hướng dẫn đặt lại mật khẩu đã được gửi.",
  };
}

export type ResetPasswordResult =
  | { ok: true; redirectTo: string }
  | { ok: false; field?: string; message: string };

/**
 * Consume a reset token and update the user's password.
 * Token is single-use and expires in RESET_TOKEN_EXPIRY_HOURS.
 */
export async function resetPasswordAction(
  _prevState: unknown,
  formData: FormData,
): Promise<ResetPasswordResult> {
  const parsed = resetPasswordSchema.safeParse({
    token: formData.get("token") ?? "",
    password: formData.get("password") ?? "",
    confirmPassword: formData.get("confirmPassword") ?? "",
  });

  if (!parsed.success) {
    const err = parsed.error.issues[0];
    return { ok: false, field: err.path[0] as string, message: err.message };
  }

  const { token, password } = parsed.data;

  const resetToken = await prisma.passwordResetToken.findUnique({
    where: { token },
    include: { user: true },
  });

  if (!resetToken) {
    return { ok: false, message: "Liên kết đặt lại mật khẩu không hợp lệ hoặc đã hết hạn." };
  }

  if (resetToken.usedAt) {
    return { ok: false, message: "Liên kết đặt lại mật khẩu đã được sử dụng." };
  }

  if (resetToken.expiresAt < new Date()) {
    return { ok: false, message: "Liên kết đặt lại mật khẩu đã hết hạn. Vui lòng yêu cầu lại." };
  }

  const hashed = await bcrypt.hash(password, 12);

  await prisma.$transaction([
    prisma.user.update({
      where: { id: resetToken.userId },
      data: { password: hashed },
    }),
    prisma.passwordResetToken.update({
      where: { id: resetToken.id },
      data: { usedAt: new Date() },
    }),
  ]);

  return { ok: true, redirectTo: "/login?reset=1" };
}

const VERIFY_TOKEN_EXPIRY_DAYS = 7;

async function sendVerificationEmail(userId: bigint, email: string, _name: string) {
  await prisma.emailVerificationToken.deleteMany({ where: { userId } });

  const token = generateSecureToken();
  const expiresAt = new Date(Date.now() + VERIFY_TOKEN_EXPIRY_DAYS * 24 * 60 * 60 * 1000);

  await prisma.emailVerificationToken.create({
    data: { userId, token, expiresAt, createdAt: new Date() },
  });

  const baseUrl = getBaseUrl();
  const verifyUrl = `${baseUrl}/verify-email?token=${token}`;
  const emailHtml = buildEmailVerificationEmail(verifyUrl);

  await sendEmail({
    to: email,
    subject: "Lumi Beauty — Xác minh địa chỉ email",
    html: emailHtml.html,
    text: emailHtml.text,
  });
}

export type VerifyEmailResult =
  | { ok: true; verified: boolean }
  | { ok: false; message: string };

/**
 * Consume an email verification token and mark the user as verified.
 * Single-use: token is deleted after use.
 */
export async function verifyEmailAction(token: string): Promise<VerifyEmailResult> {
  if (!token) return { ok: false, message: "Token không hợp lệ." };

  const verifyToken = await prisma.emailVerificationToken.findUnique({
    where: { token },
    include: { user: true },
  });

  if (!verifyToken) {
    return { ok: false, message: "Liên kết xác minh không hợp lệ hoặc đã hết hạn." };
  }

  if (verifyToken.user.emailVerifiedAt) {
    return { ok: true, verified: true };
  }

  if (verifyToken.expiresAt < new Date()) {
    return { ok: false, message: "Liên kết xác minh đã hết hạn. Vui lòng yêu cầu gửi lại." };
  }

  await prisma.$transaction([
    prisma.user.update({
      where: { id: verifyToken.userId },
      data: { emailVerifiedAt: new Date() },
    }),
    prisma.emailVerificationToken.delete({
      where: { id: verifyToken.id },
    }),
  ]);

  return { ok: true, verified: true };
}

export type ResendVerificationResult =
  | { ok: true; message: string }
  | { ok: false; message: string };

/**
 * Resend a verification email to the currently logged-in user.
 * Safe: returns ok:true even if the account is already verified.
 * Rate-limited: 3 per user per 15 minutes.
 */
export async function resendVerificationEmailAction(): Promise<ResendVerificationResult> {
  const { requireUser } = await import("@/lib/auth");
  const user = await requireUser().catch(() => null);

  if (!user) return { ok: false, message: "Vui lòng đăng nhập để gửi lại email xác minh." };

  if (user.emailVerifiedAt) {
    return { ok: true, message: "Email của bạn đã được xác minh." };
  }

  const key = `verify:${user.id.toString()}`;
  const limit = await checkRateLimit(key, 3, 15 * 60 * 1000);
  if (!limit.allowed) {
    return { ok: false, message: rateLimitMessage(limit.retryAfterSeconds) };
  }

  try {
    await sendVerificationEmail(user.id, user.email, user.name);
    return { ok: true, message: "Email xác minh đã được gửi. Vui lòng kiểm tra hộp thư." };
  } catch (err) {
    console.error("[resendVerificationEmailAction]", err);
    return { ok: false, message: "Không thể gửi email. Vui lòng thử lại sau." };
  }
}
