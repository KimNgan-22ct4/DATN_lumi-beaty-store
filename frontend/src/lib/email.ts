/**
 * Email adapter — isolated so callers never know which transport is configured.
 *
 * CURRENT: logs to console in dev, silently no-ops in production.
 * TO SWAP: set EMAIL_PROVIDER=resend or EMAIL_PROVIDER=smtp in .env.local
 *
 * Required env vars (optional for now, required when a real transport is wired):
 *   EMAIL_FROM        — "Lumi Beauty <noreply@lumibeauty.vn>"
 *   EMAIL_PROVIDER   — "log" (default) | "resend" | "smtp"
 *   RESEND_API_KEY    — Resend API key (when provider=resend)
 *   SMTP_HOST / SMTP_PORT / SMTP_USER / SMTP_PASS (when provider=smtp)
 */

export type EmailOptions = {
  to: string;
  subject: string;
  html: string;
  text?: string;
};

export async function sendEmail(options: EmailOptions): Promise<boolean> {
  const provider = process.env.EMAIL_PROVIDER ?? "log";

  if (provider === "log") {
    console.log("\n─────────────────────────────────────────────");
    console.log("[Email] Subject:", options.subject);
    console.log("[Email] To:     ", options.to);
    console.log("[Email] From:  ", process.env.EMAIL_FROM ?? "noreply@localhost");
    console.log("[Email] Body:   ", options.text ?? "(see html body)");
    console.log("─────────────────────────────────────────────\n");
    return true;
  }

  if (provider === "resend") {
    const { Resend } = await import("resend");
    const resend = new Resend(process.env.RESEND_API_KEY);
    const { error } = await resend.emails.send({
      from: process.env.EMAIL_FROM ?? "noreply@localhost",
      to: options.to,
      subject: options.subject,
      html: options.html,
      text: options.text,
    });
    if (error) throw new Error(`Resend error: ${error.message}`);
    return true;
  }

  if (provider === "smtp") {
    const nodemailer = await import("nodemailer");
    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT ?? 587),
      secure: Number(process.env.SMTP_PORT ?? 587) === 465,
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    });
    await transporter.sendMail({
      from: process.env.EMAIL_FROM,
      to: options.to,
      subject: options.subject,
      html: options.html,
      text: options.text,
    });
    return true;
  }

  throw new Error(`Unknown EMAIL_PROVIDER: "${provider}"`);
}

/* ── Email builders ──────────────────────────────────────────── */

function css() {
  return `
    body { margin: 0; padding: 0; background: #f4f4f4; font-family: Arial, sans-serif; }
    .wrap { max-width: 600px; margin: 40px auto; background: #fff; border-radius: 8px; overflow: hidden; box-shadow: 0 2px 8px rgba(0,0,0,0.1); }
    .hdr { background: #111; color: #fff; padding: 32px; text-align: center; font-size: 24px; font-weight: 700; }
    .body { padding: 40px 32px; }
    .body h2 { font-size: 20px; margin: 0 0 16px; }
    .body p { color: #555; line-height: 1.6; margin: 0 0 12px; font-size: 15px; }
    .body strong { color: #111; }
    .tbl { width: 100%%; border-collapse: collapse; margin: 16px 0; }
    .tbl th { background: #f5f5f5; padding: 10px 12px; text-align: left; font-size: 12px; color: #888; border-bottom: 1px solid #eee; }
    .tbl td { padding: 10px 12px; border-bottom: 1px solid #f0f0f0; font-size: 14px; }
    .badge { display: inline-block; padding: 4px 12px; border-radius: 20px; font-size: 12px; font-weight: 700; background: #111; color: #fff; }
    .badge-pending  { background: #f59e0b; }
    .badge-processing { background: #3b82f6; }
    .badge-shipped { background: #8b5cf6; }
    .badge-delivered { background: #22c55e; }
    .badge-cancelled { background: #dc2626; }
    .badge-awaiting_payment { background: #f59e0b; }
    .ftr { background: #f9f9f9; padding: 24px 32px; font-size: 12px; color: #999; text-align: center; }
    .red { color: #dc2626; }
  `;
}

function hdr(): string {
  return `<div style="background:#111;color:#fff;padding:32px;text-align:center"><div style="font-size:26px;font-weight:700;letter-spacing:0.05em">LUMI BEAUTY</div><div style="font-size:12px;color:#b8860b;letter-spacing:0.25em;margin-top:4px">TỎA SÁNG MỖI NGÀY</div></div>`;
}

function ftr(): string {
  return `<div style="background:#f9f9f9;padding:24px 32px;font-size:12px;color:#999;text-align:center">© ${new Date().getFullYear()} Lumi Beauty · Không phản hồi email này.</div>`;
}

function statusLabel(s: string): string {
  const m: Record<string, string> = {
    pending: "Chờ xử lý",
    awaiting_payment: "Chờ thanh toán",
    processing: "Đang xử lý",
    shipped: "Đã giao cho đơn vị vận chuyển",
    delivered: "Đã giao hàng",
    cancelled: "Đã hủy",
  };
  return m[s] ?? s;
}

function statusBadge(s: string): string {
  return `<span style="display:inline-block;padding:3px 12px;border-radius:20px;font-size:12px;font-weight:700;background:#111;color:#fff;background:${s === "processing" ? "#3b82f6" : s === "shipped" ? "#8b5cf6" : s === "delivered" ? "#22c55e" : s === "cancelled" ? "#dc2626" : s === "pending" || s === "awaiting_payment" ? "#f59e0b" : "#555"}">${statusLabel(s)}</span>`;
}

type OData = {
  orderNumber: string;
  name: string;
  email: string;
  status: string;
  paymentMethodLabel: string;
  subTotal: string;
  discountTotal: string;
  shippingTotal: string;
  grandTotal: string;
  address: string;
  items: Array<{ name: string; variant?: string; qty: number; price: string }>;
  accountUrl?: string;
};

/** Password reset */
export function buildResetPasswordEmail(resetUrl: string): { html: string; text: string } {
  const html = `<!DOCTYPE html><html lang="vi"><head><meta charset="UTF-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><title>Đặt lại mật khẩu</title><style>${css()}</style></head><body><div class="wrap">${hdr()}<div class="body"><h2>Yêu cầu đặt lại mật khẩu</h2><p>Xin chào,</p><p>Chúng tôi đã nhận yêu cầu đặt lại mật khẩu cho tài khoản Lumi Beauty của bạn.</p><p>Nhấn nút bên dưới để đặt lại mật khẩu mới. Liên kết có hiệu lực trong <strong>1 giờ</strong>.</p><p style="text-align:center"><a href="${resetUrl}" style="display:inline-block;background:#111;color:#fff;text-decoration:none;padding:14px 32px;border-radius:4px;font-weight:700;margin:16px 0">Đặt lại mật khẩu</a></p><p style="color:#888;font-size:13px">Nếu bạn không yêu cầu đặt lại mật khẩu, vui lòng bỏ qua email này. Tài khoản của bạn vẫn an toàn.</p></div>${ftr()}</div></body></html>`;
  const text = `Lumi Beauty — Yêu cầu đặt lại mật khẩu\n\nNhấn liên kết sau để đặt lại mật khẩu:\n${resetUrl}\n\nLiên kết có hiệu lực trong 1 giờ.\n\nNếu bạn không yêu cầu, vui lòng bỏ qua email này.`;
  return { html, text };
}

/** Email verification */
export function buildEmailVerificationEmail(verifyUrl: string): { html: string; text: string } {
  const html = `<!DOCTYPE html><html lang="vi"><head><meta charset="UTF-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><title>Xác minh email</title><style>${css()}</style></head><body><div class="wrap">${hdr()}<div class="body"><h2>Xác minh địa chỉ email</h2><p>Xin chào,</p><p>Cảm ơn bạn đã đăng ký tài khoản tại Lumi Beauty!</p><p>Nhấn nút bên dưới để xác minh địa chỉ email. Liên kết có hiệu lực trong <strong>7 ngày</strong>.</p><p style="text-align:center"><a href="${verifyUrl}" style="display:inline-block;background:#111;color:#fff;text-decoration:none;padding:14px 32px;border-radius:4px;font-weight:700;margin:16px 0">Xác minh email</a></p><p style="color:#888;font-size:13px">Nếu bạn không đăng ký tài khoản, vui lòng bỏ qua email này.</p></div>${ftr()}</div></body></html>`;
  const text = `Lumi Beauty — Xác minh địa chỉ email\n\nNhấn liên kết sau để xác minh email:\n${verifyUrl}\n\nLiên kết có hiệu lực trong 7 ngày.`;
  return { html, text };
}

/** Order confirmation (COD or bank transfer) */
export function buildOrderConfirmationEmail(d: OData): { html: string; text: string } {
  const rows = d.items
    .map(
      (i) =>
        `<tr><td>${i.name}${i.variant ? `<br/><small style="color:#888">${i.variant}</small>` : ""}</td><td style="text-align:center">${i.qty}</td><td style="text-align:right">${i.price}</td></tr>`,
    )
    .join("");
  const discRow =
    d.discountTotal && d.discountTotal !== "0"
      ? `<tr><td colspan="2" style="text-align:right;color:#dc2626">Giảm giá:</td><td style="text-align:right;color:#dc2626">−${d.discountTotal}</td></tr>`
      : "";
  const html = `<!DOCTYPE html><html lang="vi"><head><meta charset="UTF-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><title>Đơn hàng #${d.orderNumber}</title><style>${css()}</style></head><body><div class="wrap">${hdr()}<div class="body"><h2>Đơn hàng #${d.orderNumber}</h2><p>Xin chào ${d.name},</p><p>Cảm ơn bạn đã đặt hàng tại Lumi Beauty!</p><p>Trạng thái: ${statusBadge(d.status)}</p><table class="tbl"><thead><tr><th>Sản phẩm</th><th style="text-align:center">SL</th><th style="text-align:right">Giá</th></tr></thead><tbody>${rows}</tbody></table><table style="width:100%;margin-top:8px"><tr><td style="text-align:right;font-size:14px">Tạm tính:</td><td style="text-align:right">${d.subTotal}</td></tr>${discRow}<tr><td style="text-align:right;font-size:14px">Vận chuyển:</td><td style="text-align:right">${d.shippingTotal}</td></tr><tr><td style="text-align:right;font-weight:700">Tổng cộng:</td><td style="text-align:right;font-weight:700">${d.grandTotal}</td></tr></table><p><strong>Thanh toán:</strong> ${d.paymentMethodLabel}</p><p><strong>Địa chỉ giao hàng:</strong><br/>${d.address}</p><p>Đơn hàng sẽ được giao trong <strong>2–5 ngày làm việc</strong>.</p>${d.accountUrl ? `<p><a href="${d.accountUrl}">Xem đơn hàng trên website</a></p>` : ""}</div>${ftr()}</div></body></html>`;
  const text = [
    `Lumi Beauty — Đơn hàng #${d.orderNumber}`,
    "",
    `Xin chào ${d.name},`,
    "",
    `Cảm ơn bạn đã đặt hàng! Trạng thái: ${statusLabel(d.status)}`,
    "",
    "Chi tiết:",
    ...d.items.map((i) => `  ${i.name}${i.variant ? ` (${i.variant})` : ""} x${i.qty} — ${i.price}`),
    "",
    `Tạm tính: ${d.subTotal}`,
    d.discountTotal && d.discountTotal !== "0" ? `Giảm giá: −${d.discountTotal}` : null,
    `Vận chuyển: ${d.shippingTotal}`,
    `TỔNG CỘNG: ${d.grandTotal}`,
    "",
    `Thanh toán: ${d.paymentMethodLabel}`,
    `Địa chỉ giao hàng: ${d.address}`,
    "",
    "© Lumi Beauty",
  ]
    .filter(Boolean)
    .join("\n");
  return { html, text };
}

/** Order cancelled */
export function buildOrderCancelledEmail(d: OData): { html: string; text: string } {
  const refund =
    d.paymentMethodLabel.includes("Chuyển khoản") || d.paymentMethodLabel.includes("trước")
      ? "<p>Nếu bạn đã thanh toán trước, chúng tôi sẽ hoàn tiền trong <strong>7–14 ngày làm việc</strong>.</p>"
      : "";
  const html = `<!DOCTYPE html><html lang="vi"><head><meta charset="UTF-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><title>Đơn hàng #${d.orderNumber} đã bị hủy</title><style>${css()}</style></head><body><div class="wrap">${hdr()}<div class="body"><h2>Đơn hàng #${d.orderNumber} đã bị hủy</h2><p>Xin chào ${d.name},</p><p>Đơn hàng <strong>#${d.orderNumber}</strong> của bạn đã được hủy.</p><p>Trạng thái: ${statusBadge("cancelled")}</p>${refund}<p>Bạn có thể đặt lại đơn mới bất cứ lúc nào.</p>${d.accountUrl ? `<p><a href="${d.accountUrl}">Xem đơn hàng</a></p>` : ""}</div>${ftr()}</div></body></html>`;
  const refundText =
    d.paymentMethodLabel.includes("Chuyển khoản") || d.paymentMethodLabel.includes("trước")
      ? "\nNếu đã thanh toán trước, chúng tôi sẽ hoàn tiền trong 7–14 ngày.\n"
      : "";
  const text = [
    `Lumi Beauty — Đơn hàng #${d.orderNumber} đã bị hủy`,
    "",
    `Xin chào ${d.name},`,
    "",
    `Đơn hàng #${d.orderNumber} đã được hủy.${refundText}`,
    "",
    "© Lumi Beauty",
  ]
    .filter(Boolean)
    .join("\n");
  return { html, text };
}

/** Order status update (admin triggered) */
export function buildOrderStatusUpdateEmail(d: {
  orderNumber: string;
  name: string;
  email: string;
  oldStatus: string;
  newStatus: string;
  paymentMethodLabel: string;
  grandTotal: string;
  accountUrl?: string;
}): { html: string; text: string } {
  const shipped = d.newStatus === "shipped" ? "<p>Đơn đã được giao cho đơn vị vận chuyển. Bạn sẽ nhận mã tracking trong email tiếp theo.</p>" : "";
  const delivered = d.newStatus === "delivered" ? "<p>Cảm ơn bạn đã mua sắm tại Lumi Beauty! Chúc bạn tỏa sáng mỗi ngày 🌸</p>" : "";
  const html = `<!DOCTYPE html><html lang="vi"><head><meta charset="UTF-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><title>Đơn hàng #${d.orderNumber} — Cập nhật trạng thái</title><style>${css()}</style></head><body><div class="wrap">${hdr()}<div class="body"><h2>Cập nhật đơn hàng #${d.orderNumber}</h2><p>Xin chào ${d.name},</p><p>Trạng thái đơn hàng <strong>#${d.orderNumber}</strong> đã thay đổi:</p><p>Trước: ${statusBadge(d.oldStatus)}<br/>Hiện tại: ${statusBadge(d.newStatus)}</p><p>Thanh toán: ${d.paymentMethodLabel} · Tổng: <strong>${d.grandTotal}</strong></p>${shipped}${delivered}${d.accountUrl ? `<p><a href="${d.accountUrl}">Xem chi tiết đơn hàng</a></p>` : ""}</div>${ftr()}</div></body></html>`;
  const text = [
    `Lumi Beauty — Cập nhật đơn hàng #${d.orderNumber}`,
    "",
    `Xin chào ${d.name},`,
    "",
    `Trạng thái thay đổi:`,
    `  Trước: ${statusLabel(d.oldStatus)}`,
    `  Hiện tại: ${statusLabel(d.newStatus)}`,
    "",
    `Thanh toán: ${d.paymentMethodLabel}`,
    `Tổng cộng: ${d.grandTotal}`,
    shipped ? "\nĐơn đã giao cho đơn vị vận chuyển." : "",
    delivered ? "\nCảm ơn bạn đã mua sắm!" : "",
    "",
    "© Lumi Beauty",
  ]
    .filter(Boolean)
    .join("\n");
  return { html, text };
}
