"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { createPortal } from "react-dom";
import { OrderInvoice, type InvoiceOrder } from "@/components/order/order-invoice";
import {
  MessageCircle, X, Send, Bot, User,
  ShoppingBag, ImagePlus, ExternalLink, Tag, Sparkles,
  Minus, Plus, Trash2, Zap, ShoppingCart,
} from "lucide-react";
import type { ChatState, ProductResult } from "@/app/api/chat/route";
import type { ChatCart, ChatCartResult, VariantChoice } from "@/lib/chat-cart";
import type { CheckoutInfo, CheckoutStart, CheckoutResult, OrderSummary, PlacedOrder } from "@/lib/chat-checkout";
import {
  SKIN_CHAT_EVENT, loadSkinChatProfile, saveSkinChatProfile, skinProfileGreeting, type SkinChatProfile,
} from "@/lib/skin-chat";

type Message = {
  id: number;
  from: "bot" | "user";
  text: string;
  time: string;
  options?: string[];
  products?: ProductResult[];
  followUp?: string;
  image?: string; // base64 preview
  cart?: ChatCart; // giỏ hàng mini (chụp lại lúc gửi; nút trên giỏ luôn lấy dữ liệu mới từ server)
  variantChoice?: VariantChoice & { buyNow?: boolean; chosenId?: string };
  // Bước 1: đơn hàng (tên, số lượng, giá, tổng) để khách xác nhận
  orderReview?: { cart: ChatCart; loggedIn: boolean; prefill: CheckoutInfo; status?: "open" | "confirmed" };
  // Bước 2: thông tin giao hàng + thanh toán + nút Đặt hàng (compact = khách đã đăng nhập, dùng thông tin tài khoản)
  checkoutForm?: { prefill: CheckoutInfo; paymentMethod?: "cod" | "bank"; done?: boolean; subTotal: number; discountTotal: number; compact?: boolean };
  orderSummary?: OrderSummary & { status?: "open" | "placed" | "stale" };
  placedOrder?: PlacedOrder;
};

type CartPayload =
  | { action: "view" }
  | { action: "add"; productId: string; variantId?: string; quantity?: number }
  | { action: "update"; itemId: string; quantity: number }
  | { action: "remove"; itemId: string };

/** Thao tác này bỏ sản phẩm khỏi giỏ (nút xóa, hoặc giảm số lượng về 0) */
function isRemoval(p: CartPayload) {
  return p.action === "remove" || (p.action === "update" && p.quantity <= 0);
}

async function postCheckout<T>(body: Record<string, unknown>): Promise<CheckoutResult<T>> {
  try {
    const res = await fetch("/api/chat/checkout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    return await res.json() as CheckoutResult<T>;
  } catch {
    return { ok: false, message: "Mất kết nối, bạn thử lại giúp mình nhé." };
  }
}

/** Bước 1 của đặt hàng: thẻ "Đơn hàng của bạn" (tên, số lượng, giá, tổng) để khách bấm Xác nhận */
async function orderReviewMessage(): Promise<Partial<Message> & { text: string }> {
  const r = await postCheckout<CheckoutStart>({ action: "start" });
  if (!r.ok) return { text: r.message };
  if (!r.data.cart.items.length) return { text: "Giỏ hàng của bạn đang trống. Bạn muốn mình gợi ý sản phẩm nào không? 🌸", options: ["✨ Tư vấn sản phẩm"] };
  return {
    text: "Đây là đơn hàng của bạn, bạn kiểm tra số lượng và giá rồi bấm **Xác nhận** nhé 🧾",
    orderReview: { cart: r.data.cart, loggedIn: r.data.loggedIn, prefill: r.data.prefill, status: "open" },
  };
}

/** Phí ship giống lib/orders.ts: chuyển khoản hoặc đơn từ 500k miễn phí, còn lại 50.000đ */
const shipFee = (subTotal: number, method: "cod" | "bank") => (method === "bank" || subTotal >= 500_000 ? 0 : 50_000);
const infoComplete = (i: CheckoutInfo) => !!(i.firstName && i.phone && i.email && i.addressLine1 && i.city);

const BRAND = "#b03070";
const MAX_QTY = 20;
const CART_OPTIONS = ["🛒 Xem giỏ hàng", "✨ Tư vấn thêm"];

function getTime() {
  return new Date().toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" });
}

const WELCOME: Message = {
  id: 0, from: "bot", time: getTime(),
  text: "Xin chào! 🌸 Tôi là **Lumi AI** — trợ lý tư vấn làm đẹp của Lumi Beauty.\n\nTôi có thể giúp gì được cho bạn?\nBạn có thắc mắc gì về sản phẩm, chăm sóc da hay trang điểm — cứ hỏi tôi nhé! 💬",
  options: ["✨ Tư vấn sản phẩm", "🚚 Vận chuyển", "💝 Khuyến mãi", "📞 Liên hệ"],
};

function formatPrice(p: number) {
  return new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(p);
}

function RichText({ text }: { text: string }) {
  return (
    <>
      {text.split(/(\*\*[^*]+\*\*)/).map((part, i) =>
        part.startsWith("**") && part.endsWith("**")
          ? <strong key={i} style={{ fontWeight: 700 }}>{part.slice(2, -2)}</strong>
          : <span key={i}>{part}</span>
      )}
    </>
  );
}

/** allowZero: cho giảm từ 1 về 0 (trong giỏ hàng: về 0 là bỏ sản phẩm khỏi giỏ) */
function QtyStepper({ value, onChange, disabled, allowZero }: {
  value: number; onChange: (n: number) => void; disabled?: boolean; allowZero?: boolean;
}) {
  const btn = (enabled: boolean): React.CSSProperties => ({
    width: 22, height: 22, borderRadius: 6, border: "1px solid #f0d0df", background: "#fff",
    display: "flex", alignItems: "center", justifyContent: "center",
    cursor: enabled ? "pointer" : "not-allowed", opacity: enabled ? 1 : 0.4, padding: 0,
  });
  const min = allowZero ? 0 : 1;
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
      <button type="button" aria-label={allowZero && value <= 1 ? "Giảm về 0 và bỏ khỏi giỏ" : "Giảm số lượng"}
        disabled={disabled || value <= min} onClick={() => onChange(value - 1)} style={btn(!disabled && value > min)}>
        <Minus size={11} color={BRAND} />
      </button>
      <span style={{ minWidth: 18, textAlign: "center", fontSize: "0.75rem", fontWeight: 700, color: "#1a0a12" }}>{value}</span>
      <button type="button" aria-label="Tăng số lượng" disabled={disabled || value >= MAX_QTY} onClick={() => onChange(value + 1)} style={btn(!disabled && value < MAX_QTY)}>
        <Plus size={11} color={BRAND} />
      </button>
    </div>
  );
}

function ProductCard({ p, busy, onAdd }: {
  p: ProductResult;
  busy: boolean;
  onAdd: (p: ProductResult, quantity: number, buyNow: boolean) => void;
}) {
  const [qty, setQty] = useState(1);
  return (
    <div style={{
      padding: 10, borderRadius: 12, marginTop: 8,
      background: "linear-gradient(135deg,#fff9fb,#fff)", border: "1px solid #f0d0df",
      boxShadow: "0 1px 4px rgba(176,48,112,0.07)",
    }}>
      <a href={`/product/${p.slug}`} target="_blank" rel="noreferrer" style={{ display: "flex", gap: 10, textDecoration: "none" }}>
        <div style={{ width: 56, height: 56, borderRadius: 10, overflow: "hidden",
          background: "#fde8f0", flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>
          {p.image
            // eslint-disable-next-line @next/next/no-img-element
            ? <img src={p.image} alt={p.name} style={{ width:"100%",height:"100%",objectFit:"cover" }} />
            : <ShoppingBag size={22} color={BRAND} />}
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display:"flex", alignItems:"center", gap:4, marginBottom:2 }}>
            <Tag size={10} color="#b07090" />
            <span style={{ fontSize:"0.68rem", color:"#b07090", fontWeight:600, textTransform:"uppercase", letterSpacing:"0.04em" }}>{p.category}</span>
            {p.discount && <span style={{ background:BRAND, color:"#fff", borderRadius:4, padding:"1px 5px", fontSize:"0.62rem", fontWeight:800, marginLeft:"auto" }}>-{p.discount}%</span>}
          </div>
          <div style={{ fontSize:"0.77rem", fontWeight:700, color:"#1a0a12", lineHeight:1.35,
            overflow:"hidden", display:"-webkit-box", WebkitLineClamp:2, WebkitBoxOrient:"vertical" as const }}>
            {p.name}
          </div>
          <div style={{ display:"flex", alignItems:"center", gap:6, marginTop:4 }}>
            <span style={{ fontSize:"0.8rem", fontWeight:800, color:BRAND }}>{formatPrice(p.price)}</span>
            {p.comparePrice && p.comparePrice > p.price && (
              <span style={{ fontSize:"0.68rem", color:"#aaa", textDecoration:"line-through" }}>{formatPrice(p.comparePrice)}</span>
            )}
            <ExternalLink size={11} color={BRAND} style={{ marginLeft:"auto" }} />
          </div>
        </div>
      </a>
      {/* Mua ngay trong chat */}
      <div style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 8 }}>
        <QtyStepper value={qty} onChange={setQty} disabled={busy} />
        <button type="button" disabled={busy} onClick={() => onAdd(p, qty, false)} style={{
          flex: 1, padding: "5px 0", borderRadius: 8, border: `1.5px solid ${BRAND}`, background: "#fff",
          color: BRAND, fontSize: "0.72rem", fontWeight: 700, cursor: busy ? "wait" : "pointer", whiteSpace: "nowrap",
          display: "flex", alignItems: "center", justifyContent: "center", gap: 4,
        }}>
          <ShoppingCart size={12} /> Thêm
        </button>
        <button type="button" disabled={busy} onClick={() => onAdd(p, qty, true)} style={{
          flex: 1, padding: "5px 0", borderRadius: 8, border: "none",
          background: "linear-gradient(135deg,#b03070,#d04070)", color: "#fff",
          fontSize: "0.72rem", fontWeight: 700, cursor: busy ? "wait" : "pointer", whiteSpace: "nowrap",
          display: "flex", alignItems: "center", justifyContent: "center", gap: 4,
        }}>
          <Zap size={12} /> Mua ngay
        </button>
      </div>
    </div>
  );
}

function VariantPicker({ choice, busy, onPick }: {
  choice: NonNullable<Message["variantChoice"]>;
  busy: boolean;
  onPick: (variantId: string) => void;
}) {
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 8 }}>
      {choice.variants.map((v) => {
        const chosen = choice.chosenId === v.id;
        const disabled = busy || !v.inStock || !!choice.chosenId;
        return (
          <button key={v.id} type="button" disabled={disabled} onClick={() => onPick(v.id)} style={{
            padding: "6px 10px", borderRadius: 10, fontSize: "0.72rem", fontWeight: 600, lineHeight: 1.3,
            border: `1.5px solid ${chosen ? BRAND : "#f0d0df"}`, background: chosen ? "#fde8f0" : "#fff",
            color: v.inStock ? "#1a0a12" : "#aaa", cursor: disabled ? "default" : "pointer", textAlign: "left",
          }}>
            {v.title}<br />
            <span style={{ color: BRAND, fontWeight: 800 }}>{v.inStock ? formatPrice(v.price) : "Hết hàng"}</span>
          </button>
        );
      })}
    </div>
  );
}

/** Bước 1: đơn hàng để khách kiểm tra tên, số lượng, giá, tổng rồi bấm Xác nhận */
function OrderReviewCard({ review, busy, onQty, onRemove, onConfirm }: {
  review: NonNullable<Message["orderReview"]>;
  busy: boolean;
  onQty: (itemId: string, qty: number) => void;
  onRemove: (itemId: string) => void;
  onConfirm: () => void;
}) {
  const { cart } = review;
  const open = review.status !== "confirmed";
  const ship = shipFee(cart.subTotal, "cod");
  const total = cart.subTotal - cart.discountTotal + ship;
  return (
    <div style={{ marginTop: 8, borderRadius: 12, border: `1.5px solid ${open ? BRAND : "#f0d0df"}`, background: "#fff", overflow: "hidden" }}>
      <div style={{ padding: "8px 10px", background: "#fdf2f7", fontSize: "0.76rem", fontWeight: 800, color: "#7a1f4a" }}>
        🧾 Đơn hàng của bạn
      </div>
      {cart.items.map((it) => (
        <div key={it.id} style={{ display: "flex", gap: 8, padding: "8px 10px", borderTop: "1px solid #f8e4ee", alignItems: "center" }}>
          <div style={{ width: 40, height: 40, borderRadius: 8, overflow: "hidden", background: "#fde8f0", flexShrink: 0,
            display: "flex", alignItems: "center", justifyContent: "center" }}>
            {it.image
              // eslint-disable-next-line @next/next/no-img-element
              ? <img src={it.image} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
              : <ShoppingBag size={14} color={BRAND} />}
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: "0.73rem", fontWeight: 700, color: "#1a0a12", lineHeight: 1.3 }}>
              {it.name}{it.variantName ? <span style={{ color: "#8a6a7a", fontWeight: 500 }}> · {it.variantName}</span> : null}
            </div>
            <div style={{ fontSize: "0.68rem", color: "#5a4450", marginTop: 2 }}>
              Đơn giá: {formatPrice(it.unitPrice)}
            </div>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginTop: 4 }}>
              {open
                ? <QtyStepper value={it.quantity} disabled={busy} allowZero={cart.items.length > 1} onChange={(n) => onQty(it.id, n)} />
                : <span style={{ fontSize: "0.72rem", fontWeight: 700 }}>Số lượng: {it.quantity}</span>}
              <span style={{ fontSize: "0.74rem", fontWeight: 800, color: BRAND }}>{formatPrice(it.lineTotal)}</span>
            </div>
          </div>
          {open && cart.items.length > 1 && (
            <button type="button" aria-label={`Bỏ ${it.name}`} disabled={busy} onClick={() => onRemove(it.id)}
              style={{ border: "none", background: "none", cursor: busy ? "wait" : "pointer", padding: 4 }}>
              <Trash2 size={14} color="#b07090" />
            </button>
          )}
        </div>
      ))}
      <div style={{ padding: "8px 10px", borderTop: "1px solid #f8e4ee", display: "grid", gap: 2 }}>
        <SummaryRow label={`Tạm tính (${cart.itemCount} sản phẩm)`} value={formatPrice(cart.subTotal)} />
        {cart.discountTotal > 0 && <SummaryRow label="Giảm giá" value={`−${formatPrice(cart.discountTotal)}`} />}
        <SummaryRow label="Phí vận chuyển" value={ship ? formatPrice(ship) : "Miễn phí"} />
        <SummaryRow label="Tổng cộng" value={formatPrice(total)} strong />
        {ship > 0 && (
          <div style={{ fontSize: "0.64rem", color: "#8a6a7a" }}>Chọn chuyển khoản ở bước sau để được miễn phí vận chuyển.</div>
        )}
      </div>
      {open ? (
        <div style={{ padding: "0 10px 10px" }}>
          <button type="button" disabled={busy} onClick={onConfirm} style={{ width: "100%", padding: "8px 0", borderRadius: 10, border: "none",
            background: "linear-gradient(135deg,#b03070,#d04070)", color: "#fff", fontSize: "0.78rem", fontWeight: 800,
            cursor: busy ? "wait" : "pointer" }}>
            ✅ Xác nhận đơn hàng
          </button>
        </div>
      ) : (
        <div style={{ padding: "0 10px 8px", fontSize: "0.68rem", color: "#15803d", fontWeight: 600 }}>✓ Đã xác nhận</div>
      )}
    </div>
  );
}

const fieldStyle: React.CSSProperties = {
  width: "100%", border: "1.5px solid #f0d0df", borderRadius: 8, padding: "6px 8px",
  fontSize: "0.74rem", outline: "none", background: "#fff", color: "#1a0a12", boxSizing: "border-box",
};

/** Form giao hàng trong chat. Tỉnh / phường lấy từ cùng dữ liệu với trang thanh toán (tải khi mở form). */
function CheckoutFormCard({ form, busy, onSubmit }: {
  form: NonNullable<Message["checkoutForm"]>;
  busy: boolean;
  onSubmit: (info: CheckoutInfo, method: "cod" | "bank", expectedTotal: number) => Promise<string | null>;
}) {
  const [info, setInfo] = useState<CheckoutInfo>(form.prefill);
  const [method, setMethod] = useState<"cod" | "bank">(form.paymentMethod ?? "cod");
  const [error, setError] = useState<string | null>(null);
  const [places, setPlaces] = useState<Record<string, string[]> | null>(null);
  // Khách đã đăng nhập: chỉ hiện gọn thông tin tài khoản, bấm "Sửa" mới mở đủ ô nhập
  const [editing, setEditing] = useState(!form.compact);
  const ship = shipFee(form.subTotal, method);
  const total = form.subTotal - form.discountTotal + ship;

  useEffect(() => {
    let alive = true;
    import("@/data/vietnam-provinces-wards.json").then((m) => {
      if (alive) setPlaces((m.default ?? m) as unknown as Record<string, string[]>);
    }).catch(() => { /* không tải được -> nhập tay */ });
    return () => { alive = false; };
  }, []);

  const set = (k: keyof CheckoutInfo) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setInfo((prev) => ({ ...prev, [k]: e.target.value, ...(k === "city" ? { state: "" } : {}) }));
  const provinces = places ? Object.keys(places) : [];
  const wards = places && info.city ? places[info.city] ?? [] : [];
  const disabled = busy || form.done;

  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        setError(null);
        setError(await onSubmit(info, method, total));
      }}
      style={{ marginTop: 8, padding: 10, borderRadius: 12, border: "1px solid #f0d0df", background: "#fff",
        display: "grid", gap: 6, boxShadow: "0 1px 4px rgba(176,48,112,0.07)" }}
    >
      <div style={{ fontSize: "0.74rem", fontWeight: 800, color: "#7a1f4a", display: "flex", justifyContent: "space-between" }}>
        <span>📦 Thông tin giao hàng</span>
        {!editing && !disabled && (
          <button type="button" onClick={() => setEditing(true)} style={{ border: "none", background: "none", color: BRAND,
            fontSize: "0.7rem", fontWeight: 700, cursor: "pointer", padding: 0 }}>✏️ Sửa</button>
        )}
      </div>
      {!editing ? (
        <div style={{ fontSize: "0.72rem", color: "#3a2430", lineHeight: 1.5, background: "#fdf7f9", borderRadius: 8, padding: "6px 8px" }}>
          <strong>{[info.firstName, info.lastName].filter(Boolean).join(" ")}</strong> · {info.phone}<br />
          {[info.addressLine1, info.addressLine2, info.state, info.city].filter(Boolean).join(", ")}<br />
          <span style={{ color: "#8a6a7a" }}>{info.email}</span>
        </div>
      ) : (<>
      <input style={fieldStyle} placeholder="Họ và tên *" value={info.firstName} onChange={set("firstName")} disabled={disabled} autoComplete="name" />
      <input style={fieldStyle} placeholder="Số điện thoại *" value={info.phone} onChange={set("phone")} disabled={disabled} inputMode="tel" autoComplete="tel" />
      <input style={fieldStyle} placeholder="Email (nhận xác nhận đơn) *" value={info.email} onChange={set("email")} disabled={disabled} inputMode="email" autoComplete="email" />
      {places ? (
        <>
          <select style={fieldStyle} value={info.city} onChange={set("city")} disabled={disabled}>
            <option value="">Tỉnh / Thành phố *</option>
            {info.city && !provinces.includes(info.city) && <option value={info.city}>{info.city}</option>}
            {provinces.map((p) => <option key={p} value={p}>{p}</option>)}
          </select>
          <select style={fieldStyle} value={info.state} onChange={set("state")} disabled={disabled || !info.city}>
            <option value="">{info.city ? "Phường / Xã" : "Chọn tỉnh trước"}</option>
            {info.state && !wards.includes(info.state) && <option value={info.state}>{info.state}</option>}
            {wards.map((w) => <option key={w} value={w}>{w}</option>)}
          </select>
        </>
      ) : (
        <input style={fieldStyle} placeholder="Tỉnh / Thành phố *" value={info.city} onChange={set("city")} disabled={disabled} />
      )}
      <input style={fieldStyle} placeholder="Số nhà, tên đường *" value={info.addressLine1} onChange={set("addressLine1")} disabled={disabled} autoComplete="street-address" />
      </>)}
      <input style={fieldStyle} placeholder="Ghi chú cho shop (không bắt buộc)" value={info.customerNote} onChange={set("customerNote")} disabled={disabled} />

      <div style={{ fontSize: "0.72rem", fontWeight: 700, color: "#7a1f4a", marginTop: 2 }}>Thanh toán</div>
      {([
        ["cod", "💵 Tiền mặt khi nhận hàng (COD)", "Trả tiền mặt cho shipper khi nhận hàng"],
        ["bank", "🏦 Chuyển khoản (quét QR)", "Miễn phí vận chuyển · có mã QR sau khi đặt"],
      ] as const).map(([value, label, hint]) => (
        <label key={value} style={{ display: "flex", gap: 6, alignItems: "flex-start", padding: "6px 8px", borderRadius: 8, cursor: disabled ? "default" : "pointer",
          border: `1.5px solid ${method === value ? BRAND : "#f0d0df"}`, background: method === value ? "#fdf2f7" : "#fff" }}>
          <input type="radio" name="chat-pay" checked={method === value} onChange={() => setMethod(value)} disabled={disabled} style={{ marginTop: 2 }} />
          <span style={{ fontSize: "0.72rem", lineHeight: 1.35 }}>
            <strong>{label}</strong><br /><span style={{ color: "#8a6a7a" }}>{hint}</span>
          </span>
        </label>
      ))}
      <div style={{ borderTop: "1px dashed #f0d0df", paddingTop: 4, display: "grid", gap: 1 }}>
        <SummaryRow label="Phí vận chuyển" value={ship ? formatPrice(ship) : "Miễn phí"} />
        <SummaryRow label="Tổng thanh toán" value={formatPrice(total)} strong />
      </div>
      {error && <div role="alert" style={{ fontSize: "0.7rem", color: "#b91c1c", fontWeight: 600 }}>{error}</div>}
      {!form.done && (
        <button type="submit" disabled={busy} style={{ marginTop: 2, padding: "9px 0", borderRadius: 10, border: "none",
          background: "linear-gradient(135deg,#b03070,#d04070)", color: "#fff", fontSize: "0.78rem", fontWeight: 800,
          cursor: busy ? "wait" : "pointer" }}>
          {busy ? "Đang kiểm tra..." : "Tiếp tục · xem lại đơn hàng →"}
        </button>
      )}
    </form>
  );
}

function SummaryRow({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", fontSize: strong ? "0.8rem" : "0.72rem",
      fontWeight: strong ? 800 : 500, color: strong ? BRAND : "#3a2430", padding: "2px 0" }}>
      <span>{label}</span><span>{value}</span>
    </div>
  );
}

/** Bảng sản phẩm: tên (phân loại), số lượng × đơn giá, thành tiền — dùng chung cho thẻ xác nhận và hóa đơn */
function ItemsTable({ items }: { items: ChatCart["items"] }) {
  return (
    <div style={{ display: "grid", gap: 6 }}>
      {items.map((it, i) => (
        <div key={it.id} style={{ display: "flex", gap: 6, alignItems: "flex-start", fontSize: "0.7rem", lineHeight: 1.35 }}>
          <span style={{ color: "#8a6a7a", minWidth: 14 }}>{i + 1}.</span>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontWeight: 700, color: "#1a0a12" }}>
              {it.name}{it.variantName ? <span style={{ color: "#8a6a7a", fontWeight: 500 }}> · {it.variantName}</span> : null}
            </div>
            <div style={{ color: "#5a4450" }}>SL: <strong>{it.quantity}</strong> × {formatPrice(it.unitPrice)}</div>
          </div>
          <span style={{ fontWeight: 800, color: "#1a0a12", whiteSpace: "nowrap" }}>{formatPrice(it.lineTotal)}</span>
        </div>
      ))}
    </div>
  );
}

function TotalsBlock({ subTotal, discountTotal, shippingTotal, grandTotal, itemCount }: {
  subTotal: number; discountTotal: number; shippingTotal: number; grandTotal: number; itemCount: number;
}) {
  return (
    <div style={{ display: "grid", gap: 1 }}>
      <SummaryRow label={`Tạm tính (${itemCount} sản phẩm)`} value={formatPrice(subTotal)} />
      {discountTotal > 0 && <SummaryRow label="Giảm giá" value={`−${formatPrice(discountTotal)}`} />}
      <SummaryRow label="Phí vận chuyển" value={shippingTotal ? formatPrice(shippingTotal) : "Miễn phí"} />
      <SummaryRow label="Tổng tiền" value={formatPrice(grandTotal)} strong />
    </div>
  );
}

function CustomerBlock({ info }: { info: CheckoutInfo }) {
  const address = [info.addressLine1, info.addressLine2, info.state, info.city].filter(Boolean).join(", ");
  return (
    <div style={{ fontSize: "0.68rem", color: "#3a2430", lineHeight: 1.55 }}>
      <div><span style={{ color: "#8a6a7a" }}>Người nhận:</span> <strong>{[info.firstName, info.lastName].filter(Boolean).join(" ")}</strong></div>
      <div><span style={{ color: "#8a6a7a" }}>Điện thoại:</span> {info.phone}</div>
      {info.email && <div><span style={{ color: "#8a6a7a" }}>Email:</span> {info.email}</div>}
      <div><span style={{ color: "#8a6a7a" }}>Địa chỉ:</span> {address}</div>
      {info.customerNote && <div><span style={{ color: "#8a6a7a" }}>Ghi chú:</span> {info.customerNote}</div>}
    </div>
  );
}

const sectionTitle: React.CSSProperties = { fontSize: "0.68rem", fontWeight: 800, color: "#7a1f4a", textTransform: "uppercase", letterSpacing: "0.04em", marginBottom: 4 };
const divider = <div style={{ borderTop: "1px dashed #f0d0df", margin: "8px 0" }} />;

/** Xác nhận đơn hàng: sản phẩm, số lượng, giá, tổng tiền, người nhận, thanh toán. Đơn chỉ được tạo khi khách bấm xác nhận tại đây */
function OrderSummaryCard({ s, busy, onConfirm, onEdit }: {
  s: NonNullable<Message["orderSummary"]>;
  busy: boolean;
  onConfirm: () => void;
  onEdit: () => void;
}) {
  const open = !s.status || s.status === "open";
  const itemCount = s.items.reduce((n, it) => n + it.quantity, 0);
  return (
    <div style={{ marginTop: 8, borderRadius: 12, border: `1.5px solid ${open ? BRAND : "#f0d0df"}`, background: "#fff", overflow: "hidden",
      opacity: open ? 1 : 0.7 }}>
      <div style={{ padding: "8px 10px", background: "#fdf2f7", fontSize: "0.76rem", fontWeight: 800, color: "#7a1f4a" }}>
        🧾 Xác nhận đơn hàng
      </div>
      <div style={{ padding: "8px 10px" }}>
        <div style={sectionTitle}>Sản phẩm</div>
        <ItemsTable items={s.items} />
        {divider}
        <TotalsBlock subTotal={s.subTotal} discountTotal={s.discountTotal} shippingTotal={s.shippingTotal} grandTotal={s.grandTotal} itemCount={itemCount} />
        {divider}
        <div style={sectionTitle}>Giao đến</div>
        <CustomerBlock info={s.info} />
        {divider}
        <div style={{ fontSize: "0.7rem", color: "#3a2430" }}>
          <span style={{ color: "#8a6a7a" }}>Thanh toán:</span> <strong>{s.paymentMethod === "bank" ? "🏦 " : "💵 "}{s.paymentLabel}</strong>
        </div>
      </div>
      {open ? (
        <div style={{ display: "flex", gap: 6, padding: "0 10px 10px" }}>
          <button type="button" disabled={busy} onClick={onEdit} style={{ flex: 1, padding: "8px 0", borderRadius: 8,
            border: `1.5px solid ${BRAND}`, background: "#fff", color: BRAND, fontSize: "0.72rem", fontWeight: 700, cursor: "pointer" }}>
            ✏️ Sửa
          </button>
          <button type="button" disabled={busy} onClick={onConfirm} style={{ flex: 2.2, padding: "8px 0", borderRadius: 8, border: "none",
            background: "linear-gradient(135deg,#b03070,#d04070)", color: "#fff", fontSize: "0.74rem", fontWeight: 800,
            cursor: busy ? "wait" : "pointer" }}>
            {busy ? "Đang đặt hàng..." : `✅ Xác nhận đặt hàng`}
          </button>
        </div>
      ) : (
        <div style={{ padding: "0 10px 8px", fontSize: "0.68rem", color: s.status === "placed" ? "#15803d" : "#8a6a7a", fontWeight: 600 }}>
          {s.status === "placed" ? "✓ Đã đặt hàng" : "Thông tin đơn đã thay đổi, xem bản xác nhận mới bên dưới."}
        </div>
      )}
    </div>
  );
}

/** Đổi dữ liệu đơn trong chat sang mẫu hóa đơn in được (cùng mẫu với trang thanh toán / admin) */
function toInvoiceOrder(o: PlacedOrder): InvoiceOrder | null {
  if (!o.items?.length || !o.info || o.subTotal == null) return null;
  const address = {
    firstName: o.info.firstName, lastName: o.info.lastName, phone: o.info.phone, email: o.info.email,
    addressLine1: o.info.addressLine1, addressLine2: o.info.addressLine2, city: o.info.city, state: o.info.state,
  };
  return {
    orderNumber: o.orderNumber,
    placedAt: o.placedAt ?? null,
    customerName: [o.info.firstName, o.info.lastName].filter(Boolean).join(" "),
    customerPhone: o.info.phone,
    customerEmail: o.info.email,
    shippingAddress: address,
    billingAddress: address,
    paymentMethod: o.paymentMethod,
    paymentMethodLabel: o.paymentLabel,
    paymentStatus: "unpaid",
    subTotal: o.subTotal,
    discountTotal: o.discountTotal ?? 0,
    shippingTotal: o.shippingTotal ?? 0,
    grandTotal: o.grandTotal,
    items: o.items.map((it) => ({
      id: it.id, productName: it.name, variantName: it.variantName ?? null,
      quantity: it.quantity, unitPrice: it.unitPrice, lineTotal: it.lineTotal,
    })),
  };
}

/** Cửa sổ hóa đơn (gắn thẳng vào body để không bị khung chat cắt), có nút "In hóa đơn" -> in / lưu PDF */
function InvoiceModal({ order, onClose }: { order: InvoiceOrder; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return createPortal(
    <div className="chat-invoice-overlay" role="dialog" aria-modal="true" aria-label={`Hóa đơn ${order.orderNumber}`} onClick={onClose}
      style={{ position: "fixed", inset: 0, zIndex: 2000, background: "rgba(0,0,0,0.5)", overflowY: "auto", padding: "20px 12px",
        display: "flex", justifyContent: "center", alignItems: "flex-start" }}>
      {/* Khi in: bỏ khung cửa sổ để hóa đơn nằm đầu trang, không bị cắt */}
      <style>{`@media print { .chat-invoice-overlay, .chat-invoice-box { position: static !important; overflow: visible !important;
        background: none !important; padding: 0 !important; max-height: none !important; box-shadow: none !important; } }`}</style>
      <div className="chat-invoice-box" onClick={(e) => e.stopPropagation()}
        style={{ background: "#fff", borderRadius: 10, width: "100%", maxWidth: 640, position: "relative", padding: "44px 16px 16px",
          boxShadow: "0 16px 48px rgba(0,0,0,0.25)" }}>
        <button type="button" className="invoice-no-print" aria-label="Đóng hóa đơn" onClick={onClose}
          style={{ position: "absolute", top: 8, right: 12, border: "none", background: "none", fontSize: 28, lineHeight: 1,
            cursor: "pointer", color: "#be185d", fontWeight: 700 }}>&times;</button>
        <OrderInvoice order={order} />
      </div>
    </div>,
    document.body,
  );
}

/** Hóa đơn sau khi đặt hàng thành công */
function PlacedOrderCard({ o }: { o: PlacedOrder }) {
  const [showInvoice, setShowInvoice] = useState(false);
  const invoiceOrder = toInvoiceOrder(o);
  const [copied, setCopied] = useState<string | null>(null);
  const copy = (label: string, text: string) => {
    navigator.clipboard?.writeText(text).then(() => { setCopied(label); setTimeout(() => setCopied(null), 1500); }).catch(() => {});
  };
  const placedAt = o.placedAt ? new Date(o.placedAt) : null;
  const itemCount = o.items?.reduce((n, it) => n + it.quantity, 0) ?? 0;
  return (
    <div style={{ marginTop: 8, borderRadius: 12, border: "1.5px solid #86efac", background: "#fff", overflow: "hidden" }}>
      <div style={{ padding: "10px", background: "linear-gradient(135deg,#f0fdf4,#dcfce7)", textAlign: "center" }}>
        <div style={{ fontSize: "0.86rem", fontWeight: 900, color: "#15803d", letterSpacing: "0.06em" }}>HÓA ĐƠN BÁN HÀNG</div>
        <div style={{ fontSize: "0.66rem", color: "#166534", marginTop: 2 }}>Lumi Beauty · Đặt hàng thành công 🎉</div>
      </div>
      <div style={{ padding: "8px 10px" }}>
        <div style={{ fontSize: "0.7rem", color: "#3a2430", lineHeight: 1.6 }}>
          <div style={{ display: "flex", justifyContent: "space-between" }}>
            <span style={{ color: "#8a6a7a" }}>Mã đơn</span><strong>{o.orderNumber}</strong>
          </div>
          {placedAt && (
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span style={{ color: "#8a6a7a" }}>Ngày đặt</span>
              <span>{placedAt.toLocaleString("vi-VN", { hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit", year: "numeric" })}</span>
            </div>
          )}
          <div style={{ display: "flex", justifyContent: "space-between" }}>
            <span style={{ color: "#8a6a7a" }}>Thanh toán</span><span>{o.paymentLabel}</span>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between" }}>
            <span style={{ color: "#8a6a7a" }}>Trạng thái</span>
            <span style={{ fontWeight: 700, color: o.transfer ? "#b45309" : "#15803d" }}>{o.transfer ? "Chờ chuyển khoản" : "Thanh toán khi nhận hàng"}</span>
          </div>
        </div>
        {o.info && (<>{divider}<div style={sectionTitle}>Khách hàng</div><CustomerBlock info={o.info} /></>)}
        {o.items?.length ? (<>{divider}<div style={sectionTitle}>Sản phẩm</div><ItemsTable items={o.items} /></>) : null}
        {divider}
        {o.subTotal != null
          ? <TotalsBlock subTotal={o.subTotal} discountTotal={o.discountTotal ?? 0} shippingTotal={o.shippingTotal ?? 0} grandTotal={o.grandTotal} itemCount={itemCount} />
          : <SummaryRow label="Tổng tiền" value={formatPrice(o.grandTotal)} strong />}
      </div>
      <div style={{ padding: "0 10px 10px" }}>
      {invoiceOrder && (
        <button type="button" onClick={() => setShowInvoice(true)} style={{ width: "100%", marginBottom: 8, padding: "8px 0", borderRadius: 8,
          border: "none", background: "linear-gradient(135deg,#b03070,#d04070)", color: "#fff", fontSize: "0.74rem", fontWeight: 800, cursor: "pointer" }}>
          🖨️ Xem &amp; in hóa đơn
        </button>
      )}
      {showInvoice && invoiceOrder && <InvoiceModal order={invoiceOrder} onClose={() => setShowInvoice(false)} />}
      {o.transfer && (
        <div style={{ marginTop: 8, background: "#fff", borderRadius: 10, padding: 8, border: "1px solid #bbf7d0", textAlign: "center" }}>
          <div style={{ fontSize: "0.72rem", fontWeight: 700, color: "#1a0a12", marginBottom: 4 }}>Quét mã bằng app ngân hàng để thanh toán</div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={o.transfer.dataUrl} alt={`Mã QR chuyển khoản ${formatPrice(o.transfer.amount)} cho đơn ${o.orderNumber}`}
            style={{ width: 170, height: 170, display: "block", margin: "0 auto" }} />
          <div style={{ fontSize: "0.68rem", color: "#3a2430", textAlign: "left", marginTop: 6, lineHeight: 1.6 }}>
            Ngân hàng: <strong>{o.transfer.bankName}</strong><br />
            Số tài khoản: <strong>{o.transfer.accountNo}</strong>{" "}
            <button type="button" onClick={() => copy("stk", o.transfer!.accountNo)} style={{ border: "none", background: "none", color: BRAND, cursor: "pointer", fontSize: "0.66rem", padding: 0 }}>
              {copied === "stk" ? "đã chép" : "chép"}
            </button><br />
            {o.transfer.accountName && <>Chủ tài khoản: <strong>{o.transfer.accountName}</strong><br /></>}
            Số tiền: <strong>{formatPrice(o.transfer.amount)}</strong><br />
            Nội dung: <strong>{o.transfer.content}</strong>{" "}
            <button type="button" onClick={() => copy("nd", o.transfer!.content)} style={{ border: "none", background: "none", color: BRAND, cursor: "pointer", fontSize: "0.66rem", padding: 0 }}>
              {copied === "nd" ? "đã chép" : "chép"}
            </button>
          </div>
          <div style={{ fontSize: "0.64rem", color: "#8a6a7a", marginTop: 4, textAlign: "left" }}>
            Shop xác nhận đơn sau khi nhận được tiền. Vui lòng giữ đúng nội dung chuyển khoản.
          </div>
        </div>
      )}
      <div style={{ display: "flex", gap: 6, marginTop: 8 }}>
        {o.accountUrl && (
          <a href={o.accountUrl} style={{ flex: 1, textAlign: "center", padding: "6px 0", borderRadius: 8, background: "#15803d",
            color: "#fff", fontSize: "0.72rem", fontWeight: 700, textDecoration: "none" }}>Xem đơn hàng</a>
        )}
        <a href="/shop" style={{ flex: 1, textAlign: "center", padding: "6px 0", borderRadius: 8, border: "1.5px solid #15803d",
          color: "#15803d", fontSize: "0.72rem", fontWeight: 700, textDecoration: "none" }}>Mua tiếp</a>
      </div>
      <div style={{ fontSize: "0.62rem", color: "#8a6a7a", textAlign: "center", marginTop: 6 }}>Cảm ơn bạn đã mua sắm tại Lumi Beauty 💖</div>
      </div>
    </div>
  );
}

function CartCard({ cart, busy, onUpdate, onRemove, onCheckout }: {
  cart: ChatCart;
  busy: boolean;
  onUpdate: (itemId: string, qty: number) => void;
  onRemove: (itemId: string) => void;
  onCheckout: () => void;
}) {
  if (!cart.items.length) {
    return (
      <div style={{ marginTop: 8, padding: 10, borderRadius: 12, border: "1px dashed #f0d0df", fontSize: "0.75rem", color: "#8a6a7a" }}>
        Giỏ hàng đang trống.
      </div>
    );
  }
  const pct = Math.min(100, Math.round((cart.subTotal / (cart.subTotal + cart.freeShippingRemaining || 1)) * 100));
  return (
    <div style={{ marginTop: 8, borderRadius: 12, border: "1px solid #f0d0df", background: "#fff", overflow: "hidden",
      boxShadow: "0 1px 4px rgba(176,48,112,0.07)" }}>
      <div style={{ padding: "8px 10px", background: "#fdf2f7", fontSize: "0.74rem", fontWeight: 800, color: "#7a1f4a",
        display: "flex", alignItems: "center", gap: 6 }}>
        <ShoppingCart size={13} /> Giỏ hàng · {cart.itemCount} sản phẩm
      </div>
      {cart.items.map((it) => (
        <div key={it.id} style={{ display: "flex", gap: 8, padding: "8px 10px", borderTop: "1px solid #f8e4ee", alignItems: "center" }}>
          <div style={{ width: 36, height: 36, borderRadius: 8, overflow: "hidden", background: "#fde8f0", flexShrink: 0,
            display: "flex", alignItems: "center", justifyContent: "center" }}>
            {it.image
              // eslint-disable-next-line @next/next/no-img-element
              ? <img src={it.image} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
              : <ShoppingBag size={14} color={BRAND} />}
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: "0.72rem", fontWeight: 700, color: "#1a0a12", lineHeight: 1.3,
              overflow: "hidden", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical" as const }}>
              {it.name}
            </div>
            {it.variantName && <div style={{ fontSize: "0.64rem", color: "#8a6a7a" }}>{it.variantName}</div>}
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginTop: 4 }}>
              <QtyStepper value={it.quantity} disabled={busy} allowZero onChange={(n) => onUpdate(it.id, n)} />
              <span style={{ fontSize: "0.72rem", fontWeight: 800, color: BRAND }}>{formatPrice(it.lineTotal)}</span>
            </div>
          </div>
          <button type="button" aria-label={`Bỏ ${it.name} khỏi giỏ`} disabled={busy} onClick={() => onRemove(it.id)}
            style={{ border: "none", background: "none", cursor: busy ? "wait" : "pointer", padding: 4 }}>
            <Trash2 size={14} color="#b07090" />
          </button>
        </div>
      ))}
      <div style={{ padding: "8px 10px", borderTop: "1px solid #f8e4ee" }}>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.76rem", fontWeight: 800, color: "#1a0a12" }}>
          <span>Tạm tính</span><span>{formatPrice(cart.subTotal - cart.discountTotal)}</span>
        </div>
        <div style={{ marginTop: 6, fontSize: "0.66rem", color: cart.freeShippingRemaining ? "#8a6a7a" : "#15803d" }}>
          {cart.freeShippingRemaining
            ? <>🚚 Thêm <strong>{formatPrice(cart.freeShippingRemaining)}</strong> nữa để được miễn phí vận chuyển</>
            : <>🚚 Đơn đã đủ điều kiện miễn phí vận chuyển</>}
        </div>
        <div style={{ height: 4, borderRadius: 4, background: "#f8e4ee", marginTop: 4, overflow: "hidden" }}>
          <div style={{ width: `${pct}%`, height: "100%", background: cart.freeShippingRemaining ? "#e06090" : "#22c55e" }} />
        </div>
        <div style={{ display: "flex", gap: 6, marginTop: 8 }}>
          <a href="/cart" style={{ flex: 1, textAlign: "center", padding: "6px 0", borderRadius: 8, border: `1.5px solid ${BRAND}`,
            color: BRAND, fontSize: "0.72rem", fontWeight: 700, textDecoration: "none" }}>Xem giỏ hàng</a>
          <button type="button" disabled={busy} onClick={onCheckout} style={{ flex: 1.3, padding: "6px 0", borderRadius: 8, border: "none",
            background: "linear-gradient(135deg,#b03070,#d04070)", color: "#fff", fontSize: "0.72rem", fontWeight: 700,
            cursor: busy ? "wait" : "pointer" }}>Thanh toán →</button>
        </div>
      </div>
    </div>
  );
}

function TypingDots() {
  return (
    <div style={{ display:"flex", alignItems:"center", gap:7, padding:"4px 0" }}>
      <div style={{ width:28, height:28, borderRadius:"50%", background:"#fde8f0",
        display:"flex", alignItems:"center", justifyContent:"center", flexShrink:0 }}>
        <Bot size={13} color="#b03070" />
      </div>
      <div style={{ background:"#fde8f0", borderRadius:"4px 16px 16px 16px", padding:"10px 14px" }}>
        <span style={{ display:"inline-flex", gap:4, alignItems:"center" }}>
          {[0,1,2].map(i => (
            <span key={i} style={{
              width:6, height:6, borderRadius:"50%", background:"#b03070", display:"inline-block",
              animation:`chatBounce 1.1s ${i*0.18}s infinite ease-in-out`,
            }} />
          ))}
        </span>
      </div>
    </div>
  );
}

const STORAGE_KEY = "lumi_chat_history";
const STATE_KEY = "lumi_chat_state";
const UNREAD_KEY = "lumi_chat_unread";
const SESSION_KEY = "lumi_chat_session_id";

function loadHistory(): { msgs: Message[]; isReturning: boolean } {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const msgs = JSON.parse(raw) as Message[];
      // Có lịch sử thực sự (nhiều hơn chỉ tin chào)
      if (msgs.length > 1) return { msgs, isReturning: true };
    }
  } catch { /* ignore */ }
  return { msgs: [WELCOME], isReturning: false };
}

function loadState(): ChatState {
  try {
    const raw = localStorage.getItem(STATE_KEY);
    if (raw) return JSON.parse(raw) as ChatState;
  } catch { /* ignore */ }
  return { step: "greeting" };
}

function createSessionId() {
  return `lumi-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function loadSessionId() {
  try {
    const stored = localStorage.getItem(SESSION_KEY);
    if (stored) return stored;
    const next = createSessionId();
    localStorage.setItem(SESSION_KEY, next);
    return next;
  } catch {
    return createSessionId();
  }
}

export function ChatBox() {
  const [open, setOpen] = useState(false);
  // Khởi tạo rỗng, tránh flash WELCOME trước khi localStorage load
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [typing, setTyping] = useState(false);
  const [chatState, setChatState] = useState<ChatState>({ step: "greeting" });
  const [unread, setUnread] = useState(0);
  const [dragOver, setDragOver] = useState(false);
  const [showBubble, setShowBubble] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const [isReturning, setIsReturning] = useState(false);
  const [sessionId, setSessionId] = useState("");
  const [cartBusy, setCartBusy] = useState(false);
  // Kết quả phân tích tình trạng da gần nhất (gửi từ trang /skin-analysis), gửi kèm mỗi câu hỏi
  const [skinProfile, setSkinProfile] = useState<SkinChatProfile | null>(null);
  const router = useRouter();
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  // Load từ localStorage sau khi hydrate
  useEffect(() => {
    const { msgs, isReturning: returning } = loadHistory();
    const savedState = loadState();
    const savedUnread = parseInt(localStorage.getItem(UNREAD_KEY) ?? "0", 10);
    setSessionId(loadSessionId());
    setSkinProfile(loadSkinChatProfile());
    setMessages(msgs);
    setChatState(savedState);
    setUnread(returning ? (isNaN(savedUnread) ? 0 : savedUnread) : 1);
    setIsReturning(returning);
    setHydrated(true);
  }, []);

  // Trang phân tích tình trạng da bấm "Hỏi Lumi AI về kết quả này" -> nhận kết quả, mở khung chat
  useEffect(() => {
    const onSkinResult = (e: Event) => {
      const profile = (e as CustomEvent<SkinChatProfile>).detail;
      if (!profile) return;
      saveSkinChatProfile(profile);
      setSkinProfile(profile);
      const greeting = skinProfileGreeting(profile);
      setMessages(prev => [...prev, {
        id: Date.now(), from: "bot", text: greeting.text, time: getTime(), options: greeting.options,
      }]);
      setChatState(s => ({ ...s, step: "free" }));
      setOpen(true);
    };
    window.addEventListener(SKIN_CHAT_EVENT, onSkinResult);
    return () => window.removeEventListener(SKIN_CHAT_EVENT, onSkinResult);
  }, []);

  // Lưu messages vào localStorage mỗi khi thay đổi
  useEffect(() => {
    if (!hydrated) return;
    try {
      // Chỉ lưu tối đa 50 tin nhắn gần nhất để tránh localStorage đầy
      const toSave = messages.slice(-50);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(toSave));
    } catch { /* ignore */ }
  }, [messages, hydrated]);

  // Lưu state
  useEffect(() => {
    if (!hydrated) return;
    try { localStorage.setItem(STATE_KEY, JSON.stringify(chatState)); } catch { /* ignore */ }
  }, [chatState, hydrated]);

  // Lưu unread
  useEffect(() => {
    if (!hydrated) return;
    try { localStorage.setItem(UNREAD_KEY, String(unread)); } catch { /* ignore */ }
  }, [unread, hydrated]);

  useEffect(() => {
    if (open) {
      setUnread(0);
      setShowBubble(false);
      setTimeout(() => inputRef.current?.focus(), 200);
    }
  }, [open]);

  // Hiện bubble thông báo sau 3 giây khi chưa mở chat
  useEffect(() => {
    if (!open) {
      const t = setTimeout(() => setShowBubble(true), 3000);
      return () => clearTimeout(t);
    }
  }, [open]);

  useEffect(() => {
    // Đợi thẻ sản phẩm / giỏ hàng render xong (ảnh làm thay đổi chiều cao) rồi mới cuộn xuống cuối.
    // Thẻ dài (xác nhận đơn, hóa đơn) thì cuộn tới đầu tin nhắn để khách đọc từ trên xuống.
    const t = setTimeout(() => {
      const last = messages[messages.length - 1];
      if (!typing && last && (last.placedOrder || last.orderSummary)) {
        document.querySelector(`[data-chat-msg="${last.id}"]`)?.scrollIntoView({ behavior: "smooth", block: "start" });
      } else {
        bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
      }
    }, 120);
    return () => clearTimeout(t);
  }, [messages, typing]);

  const callApi = useCallback(async (text: string, nextHistory: Message[], imageType?: string) => {
    setTyping(true);
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: text,
          state: chatState,
          imageType,
          sessionId,
          skinProfile: skinProfile ?? undefined,
          history: nextHistory.map((item, i) => ({
            from: item.from,
            text: item.text,
            time: item.time,
            products: item.products,
            // Backend đọc ảnh ở tin cuối cùng để Gemini phân tích; chỉ gửi ảnh của tin mới nhất cho nhẹ request
            ...(i === nextHistory.length - 1 && item.image ? { image: item.image } : {}),
          })),
        }),
      });
      const data = await res.json().catch(() => null) as {
        reply?: string; state?: ChatState;
        options?: string[]; products?: ProductResult[]; followUp?: string;
        cart?: ChatCart; variantChoice?: VariantChoice; startCheckout?: boolean;
      } | null;
      // Server lỗi (404/500, backend chưa chạy...) -> báo lỗi thay vì hiện bong bóng trống
      if (!res.ok || !data?.reply) throw new Error(`chat api ${res.status}`);
      const reply = data.reply;
      if (data.state) setChatState(data.state);
      // Tăng unread nếu chat đang đóng
      if (!open) setUnread(u => u + 1);
      setMessages(prev => [...prev, {
        id: Date.now()+1, from:"bot", text:reply, time:getTime(),
        options:data.options, products:data.products, followUp:data.followUp,
        cart:data.cart, variantChoice:data.variantChoice,
      }]);
      // Câu chat đã đổi giỏ hàng -> cập nhật số trên biểu tượng giỏ ở đầu trang
      if (data.cart) router.refresh();
      // "Thanh toán" / "đặt hàng" / "mua <sản phẩm>" -> hiện thẻ đơn hàng để khách xác nhận
      if (data.startCheckout) {
        router.refresh();
        const form = await orderReviewMessage();
        setMessages(prev => [...prev, { id: Date.now() + 2, from: "bot", time: getTime(), ...form }]);
      }
    } catch {
      setMessages(prev => [...prev, { id:Date.now()+1, from:"bot", time:getTime(), text:"Xin lỗi, có lỗi xảy ra. Thử lại nhé!" }]);
    } finally {
      setTyping(false);
    }
  }, [chatState, sessionId, skinProfile, open, router]);

  /** Gọi API giỏ hàng của chat (nút trên thẻ sản phẩm / giỏ mini). */
  const runCartAction = useCallback(async (payload: CartPayload): Promise<ChatCartResult | null> => {
    setCartBusy(true);
    try {
      const res = await fetch("/api/chat/cart", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json() as ChatCartResult;
      if ("cart" in data && data.cart) router.refresh();
      return data;
    } catch {
      return { ok: false, message: "Mất kết nối, bạn thử lại giúp mình nhé." };
    } finally {
      setCartBusy(false);
    }
  }, [router]);

  const pushBot = useCallback((m: Partial<Message> & { text: string }) => {
    setMessages(prev => [...prev, { id: Date.now() + Math.random(), from: "bot", time: getTime(), ...m }]);
  }, []);

  /** Bấm "Thêm" / "Mua ngay" trên thẻ sản phẩm, hoặc chọn phân loại */
  const addProduct = useCallback(async (productId: string, quantity: number, buyNow: boolean, variantId?: string) => {
    const r = await runCartAction({ action: "add", productId, variantId, quantity });
    if (!r) return;
    if (!r.ok && "variantChoice" in r && r.variantChoice) {
      pushBot({ text: r.message, variantChoice: { ...r.variantChoice, buyNow } });
      return;
    }
    if (r.ok && buyNow) {
      // Mua ngay: thêm vào giỏ rồi hiện thẻ đơn hàng để khách xác nhận (không rời trang)
      pushBot({ text: r.message });
      pushBot(await orderReviewMessage());
      return;
    }
    pushBot({
      text: r.ok ? `${r.message}\nBạn muốn thanh toán luôn hay xem thêm sản phẩm khác?` : r.message,
      cart: "cart" in r ? r.cart : undefined,
      options: CART_OPTIONS,
    });
  }, [runCartAction, pushBot]);

  const pickVariant = useCallback((msgId: number, choice: NonNullable<Message["variantChoice"]>, variantId: string) => {
    setMessages(prev => prev.map(m => m.id === msgId && m.variantChoice ? { ...m, variantChoice: { ...m.variantChoice, chosenId: variantId } } : m));
    void addProduct(choice.productId, choice.quantity, !!choice.buyNow, variantId);
  }, [addProduct]);

  /** Sửa số lượng / xóa trong giỏ mini: cập nhật ngay trên thẻ giỏ đó thay vì thêm tin nhắn mới */
  const changeCart = useCallback(async (msgId: number, payload: CartPayload) => {
    const r = await runCartAction(payload);
    if (!r) return;
    if ("cart" in r && r.cart) {
      setMessages(prev => prev.map(m => m.id === msgId ? { ...m, cart: r.cart } : m));
    }
    // Báo lỗi, hoặc báo khi sản phẩm bị bỏ khỏi giỏ (bấm xóa / giảm số lượng về 0)
    if (!r.ok || isRemoval(payload)) pushBot({ text: r.message });
  }, [runCartAction, pushBot]);

  /** Bấm "Thanh toán →" trên giỏ mini */
  const openCheckout = useCallback(async () => {
    setCartBusy(true);
    try {
      pushBot(await orderReviewMessage());
    } finally {
      setCartBusy(false);
    }
  }, [pushBot]);

  const patchMessage = useCallback((msgId: number, patch: (m: Message) => Message) => {
    setMessages(prev => prev.map(m => m.id === msgId ? patch(m) : m));
  }, []);

  /** Sửa số lượng / bỏ sản phẩm ngay trên thẻ "Đơn hàng của bạn" */
  const changeReview = useCallback(async (msgId: number, payload: CartPayload) => {
    const r = await runCartAction(payload);
    if (!r) return;
    if ("cart" in r && r.cart) {
      const cart = r.cart;
      patchMessage(msgId, m => ({ ...m, orderReview: m.orderReview && { ...m.orderReview, cart } }));
    }
    if (!r.ok || isRemoval(payload)) pushBot({ text: r.message });
  }, [runCartAction, patchMessage, pushBot]);

  /** Bấm "Xác nhận đơn hàng" -> khách vãng lai: form điền thông tin; đã đăng nhập: thông tin tài khoản (gọn) */
  const confirmReview = useCallback((msgId: number, review: NonNullable<Message["orderReview"]>) => {
    patchMessage(msgId, m => ({ ...m, orderReview: m.orderReview && { ...m.orderReview, status: "confirmed" } }));
    const compact = review.loggedIn && infoComplete(review.prefill);
    pushBot({
      text: compact
        ? "Mình sẽ giao tới thông tin trong tài khoản của bạn. Bạn chọn **tiền mặt** hoặc **chuyển khoản** rồi bấm **Tiếp tục** nhé 📦"
        : review.loggedIn
          ? "Tài khoản của bạn chưa đủ thông tin giao hàng. Bạn bổ sung, chọn **tiền mặt** hoặc **chuyển khoản** rồi bấm **Tiếp tục** nhé 📦"
          : "Bạn đang mua với tư cách khách. Bạn điền thông tin người nhận, chọn **tiền mặt** hoặc **chuyển khoản** rồi bấm **Tiếp tục** nhé 📦",
      checkoutForm: {
        prefill: review.prefill,
        subTotal: review.cart.subTotal,
        discountTotal: review.cart.discountTotal,
        compact,
      },
    });
  }, [patchMessage, pushBot]);

  /**
   * Bấm "Tiếp tục" trên form: kiểm tra thông tin + tính phí ship / tổng tiền, rồi hiện thẻ "Xác nhận đơn hàng"
   * (danh sách sản phẩm, số lượng, giá, tổng tiền, người nhận, thanh toán). Đơn chỉ được tạo khi khách bấm xác nhận ở thẻ đó.
   */
  const placeFromForm = useCallback(async (msgId: number, info: CheckoutInfo, method: "cod" | "bank", expectedTotal: number) => {
    setCartBusy(true);
    try {
      const prep = await postCheckout<OrderSummary>({ action: "prepare", info, paymentMethod: method });
      if (!prep.ok) return prep.message;
      patchMessage(msgId, m => ({ ...m, checkoutForm: m.checkoutForm && { ...m.checkoutForm, prefill: info, paymentMethod: method, done: true } }));
      pushBot({
        text: prep.data.grandTotal !== expectedTotal
          ? "Giỏ hàng vừa thay đổi nên tổng tiền đã được cập nhật. Bạn kiểm tra lại đơn rồi bấm **Xác nhận đặt hàng** nhé 🧾"
          : "Bạn kiểm tra lại đơn hàng bên dưới, đúng rồi thì bấm **Xác nhận đặt hàng** nhé 🧾",
        orderSummary: { ...prep.data, status: "open" },
      });
      return null;
    } finally {
      setCartBusy(false);
    }
  }, [patchMessage, pushBot]);

  /** Chỉ tại đây đơn hàng mới được tạo (khách bấm nút "Đặt hàng") */
  const confirmSummary = useCallback(async (msgId: number, s: OrderSummary) => {
    setCartBusy(true);
    try {
      const r = await postCheckout<PlacedOrder>({ action: "confirm", info: s.info, paymentMethod: s.paymentMethod, token: s.token });
      if (r.ok) {
        patchMessage(msgId, m => ({ ...m, orderSummary: m.orderSummary && { ...m.orderSummary, status: "placed" } }));
        pushBot({
          text: r.data.transfer
            ? "Đặt hàng thành công 💖 Đây là hóa đơn của bạn. Bạn quét mã QR trong hóa đơn để chuyển khoản nhé, email xác nhận đã được gửi tới bạn."
            : "Đặt hàng thành công 💖 Đây là hóa đơn của bạn. Đơn sẽ được giao trong 2–5 ngày, bạn thanh toán tiền mặt khi nhận hàng nhé. Email xác nhận đã được gửi tới bạn.",
          placedOrder: r.data,
        });
        router.refresh();
        return;
      }
      if (r.summary) {
        // Giỏ / thông tin đã đổi hoặc hết hạn -> tóm tắt cũ không dùng được nữa, đưa tóm tắt mới
        patchMessage(msgId, m => ({ ...m, orderSummary: m.orderSummary && { ...m.orderSummary, status: "stale" } }));
        pushBot({ text: r.message, orderSummary: { ...r.summary, status: "open" } });
      } else {
        pushBot({ text: r.message });
      }
    } finally {
      setCartBusy(false);
    }
  }, [patchMessage, pushBot, router]);

  const editSummary = useCallback((msgId: number, s: OrderSummary) => {
    patchMessage(msgId, m => ({ ...m, orderSummary: m.orderSummary && { ...m.orderSummary, status: "stale" } }));
    pushBot({
      text: "Bạn sửa lại thông tin bên dưới rồi bấm **Tiếp tục** nhé:",
      checkoutForm: { prefill: s.info, paymentMethod: s.paymentMethod, subTotal: s.subTotal, discountTotal: s.discountTotal },
    });
  }, [patchMessage, pushBot]);

  const sendText = useCallback((text: string) => {
    if (!text.trim() || typing) return;
    const userMessage: Message = { id:Date.now(), from:"user", text, time:getTime() };
    const nextHistory = [...messages, userMessage];
    setMessages(nextHistory);
    setInput("");
    callApi(text, nextHistory);
  }, [typing, callApi, messages]);

  const closeChat = useCallback(() => {
    setOpen(false);
    setMessages([WELCOME]);
    setChatState({ step: "greeting" });
    try {
      localStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem(STATE_KEY);
      localStorage.removeItem(UNREAD_KEY);
      localStorage.removeItem(SESSION_KEY);
    } catch { /* ignore */ }
    const nextSessionId = createSessionId();
    setSessionId(nextSessionId);
    try { localStorage.setItem(SESSION_KEY, nextSessionId); } catch { /* ignore */ }
  }, []);

  const handleImage = useCallback((file: File) => {
    if (!file.type.startsWith("image/")) return;
    const reader = new FileReader();
    reader.onload = () => {
      const b64 = reader.result as string;
      const userMessage: Message = { id:Date.now(), from:"user", text:"", time:getTime(), image:b64 };
      const nextHistory = [...messages, userMessage];
      setMessages(nextHistory);
      const itype = file.name.toLowerCase().includes("makeup") || file.name.toLowerCase().includes("son")
        ? "makeup" : "skincare";
      callApi("ảnh sản phẩm", nextHistory, itype);
    };
    reader.readAsDataURL(file);
  }, [callApi, messages]);

  const onFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) handleImage(file);
    e.target.value = "";
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault(); setDragOver(false);
    const file = e.dataTransfer.files[0];
    if (file) handleImage(file);
  };

  return (
    <>
      <style>{`
        @keyframes chatBounce { 0%,60%,100%{transform:translateY(0)} 30%{transform:translateY(-5px)} }
        @keyframes chatSlide { from{opacity:0;transform:translateY(20px) scale(0.96)} to{opacity:1;transform:translateY(0) scale(1)} }
        @keyframes chatPulse { 0%,100%{box-shadow:0 4px 24px rgba(176,48,112,0.45)} 50%{box-shadow:0 4px 32px rgba(176,48,112,0.7)} }
        .chat-fab:hover { transform:scale(1.08)!important; }
        .chat-opt-btn:hover { background:#b03070!important; color:#fff!important; }
      `}</style>

      {/* Chat window */}
      {open && (
        <div
          style={{ position:"fixed", bottom:90, right:20, zIndex:999,
            width:360, maxWidth:"calc(100vw - 24px)",
            background:"#fff", borderRadius:22,
            boxShadow:"0 16px 56px rgba(176,48,112,0.22), 0 2px 8px rgba(0,0,0,0.06)",
            display:"flex", flexDirection:"column",
            border:"1px solid #f0d0df", maxHeight:"78vh", overflow:"hidden",
            animation:"chatSlide 0.25s ease-out",
          }}
          onDragOver={e => { e.preventDefault(); setDragOver(true); }}
          onDragLeave={() => setDragOver(false)}
          onDrop={onDrop}
        >
          {/* Header */}
          <div style={{ background:"linear-gradient(135deg,#a02060 0%,#c8406e 60%,#e06080 100%)",
            padding:"12px 16px", display:"flex", alignItems:"center", justifyContent:"space-between", flexShrink:0 }}>
            <div style={{ display:"flex", alignItems:"center", gap:10 }}>
              <div style={{ width:40, height:40, borderRadius:"50%",
                background:"rgba(255,255,255,0.18)", border:"2px solid rgba(255,255,255,0.35)",
                display:"flex", alignItems:"center", justifyContent:"center" }}>
                <Sparkles size={18} color="#fff" />
              </div>
              <div>
                <div style={{ color:"#fff", fontWeight:800, fontSize:"0.9rem", letterSpacing:"-0.01em" }}>Lumi AI</div>
                <div style={{ color:"rgba(255,255,255,0.85)", fontSize:"0.68rem", display:"flex", alignItems:"center", gap:4 }}>
                  <span style={{ width:6,height:6,borderRadius:"50%",background:"#4ade80",display:"inline-block" }}/>
                  Tư vấn viên trực tuyến
                </div>
              </div>
            </div>
            {/* Nút xóa lịch sử */}
            <button
              title="Xóa lịch sử trò chuyện"
              onClick={() => {
                if (!confirm("Xóa toàn bộ lịch sử trò chuyện?")) return;
                localStorage.removeItem(STORAGE_KEY);
                localStorage.removeItem(STATE_KEY);
                localStorage.removeItem(UNREAD_KEY);
                localStorage.removeItem(SESSION_KEY);
                setMessages([WELCOME]);
                setChatState({ step: "greeting" });
                setUnread(0);
                const nextSessionId = createSessionId();
                setSessionId(nextSessionId);
                localStorage.setItem(SESSION_KEY, nextSessionId);
              }}
              style={{ background:"rgba(255,255,255,0.1)", border:"none", cursor:"pointer",
                borderRadius:"50%", width:28, height:28, marginRight:4,
                display:"flex", alignItems:"center", justifyContent:"center",
                fontSize:"0.65rem", color:"rgba(255,255,255,0.7)", fontWeight:700 }}
            >
              🗑
            </button>
            <button onClick={closeChat}
              style={{ background:"rgba(255,255,255,0.15)", border:"none", cursor:"pointer",
                borderRadius:"50%", width:32, height:32,
                display:"flex", alignItems:"center", justifyContent:"center",
                transition:"background 0.2s" }}>
              <X size={16} color="#fff" />
            </button>
          </div>

          {/* Drag overlay */}
          {dragOver && (
            <div style={{ position:"absolute", inset:0, zIndex:10, background:"rgba(176,48,112,0.12)",
              display:"flex", alignItems:"center", justifyContent:"center",
              border:"2px dashed #b03070", borderRadius:22, pointerEvents:"none" }}>
              <div style={{ textAlign:"center", color:"#b03070" }}>
                <ImagePlus size={32} style={{ margin:"0 auto 8px" }} />
                <div style={{ fontWeight:700 }}>Thả ảnh vào đây</div>
              </div>
            </div>
          )}

          {/* Messages */}
          <div style={{ flex:1, overflowY:"auto", padding:"14px 12px",
            display:"flex", flexDirection:"column", gap:12, minHeight:0,
            scrollbarWidth:"thin", scrollbarColor:"#f0d0df transparent" }}>
            {/* Banner trở lại nhỏ gọn cho returning user */}
            {isReturning && hydrated && (
              <div style={{ textAlign:"center", padding:"6px 12px", borderRadius:20,
                background:"#fde8f0", fontSize:"0.7rem", color:"#b07090", fontStyle:"italic" }}>
                👋 Chào bạn trở lại! Tiếp tục cuộc trò chuyện...
              </div>
            )}
            {messages.map(msg => (
              <div key={msg.id} data-chat-msg={msg.id} style={{ display:"flex", flexDirection:"column", scrollMarginTop: 8,
                alignItems:msg.from==="user"?"flex-end":"flex-start" }}>
                <div style={{ display:"flex", alignItems:"flex-start", gap:7,
                  flexDirection:msg.from==="user"?"row-reverse":"row" }}>
                  <div style={{ width:28, height:28, borderRadius:"50%", flexShrink:0,
                    background:msg.from==="bot"?"linear-gradient(135deg,#fde8f0,#f9d0e8)":"linear-gradient(135deg,#b03070,#d04070)",
                    display:"flex", alignItems:"center", justifyContent:"center", marginTop:2,
                    boxShadow:"0 2px 6px rgba(176,48,112,0.2)" }}>
                    {msg.from==="bot" ? <Bot size={13} color="#b03070"/> : <User size={13} color="#fff"/>}
                  </div>

                  <div style={{ maxWidth: msg.orderSummary || msg.placedOrder || msg.orderReview || msg.checkoutForm ? 285 : 250,
                    width: msg.orderSummary || msg.placedOrder ? 285 : undefined }}>
                    {/* Image bubble */}
                    {msg.image && (
                      <div style={{ borderRadius:14, overflow:"hidden", marginBottom:4,
                        border:"2px solid #f0d0df", boxShadow:"0 2px 8px rgba(0,0,0,0.08)" }}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={msg.image} alt="uploaded" style={{ width:"100%", maxHeight:180, objectFit:"cover", display:"block" }} />
                      </div>
                    )}
                    {/* Text bubble */}
                    {msg.text && (
                      <div style={{
                        padding:"9px 13px",
                        borderRadius:msg.from==="user"?"16px 4px 16px 16px":"4px 16px 16px 16px",
                        background:msg.from==="user"?"linear-gradient(135deg,#b03070,#d04070)":"linear-gradient(135deg,#fff5f9,#fde8f0)",
                        color:msg.from==="user"?"#fff":"#1a0a12",
                        fontSize:"0.81rem", lineHeight:1.65, whiteSpace:"pre-line",
                        boxShadow:msg.from==="user"?"0 2px 8px rgba(176,48,112,0.3)":"0 1px 4px rgba(176,48,112,0.08)",
                      }}>
                        <RichText text={msg.text} />
                      </div>
                    )}
                    {/* Product cards */}
                    {msg.products?.map(p => (
                      <ProductCard key={p.id} p={p} busy={cartBusy}
                        onAdd={(prod, qty, buyNow) => void addProduct(prod.id, qty, buyNow)} />
                    ))}
                    {/* Chọn phân loại (dung tích / màu) */}
                    {msg.variantChoice && (
                      <VariantPicker choice={msg.variantChoice} busy={cartBusy}
                        onPick={(vid) => pickVariant(msg.id, msg.variantChoice!, vid)} />
                    )}
                    {/* Giỏ hàng mini */}
                    {msg.cart && (
                      <CartCard cart={msg.cart} busy={cartBusy}
                        onUpdate={(itemId, qty) => void changeCart(msg.id, { action: "update", itemId, quantity: qty })}
                        onRemove={(itemId) => void changeCart(msg.id, { action: "remove", itemId })}
                        onCheckout={() => void openCheckout()} />
                    )}
                    {/* Thanh toán trong chat */}
                    {msg.orderReview && (
                      <OrderReviewCard review={msg.orderReview} busy={cartBusy}
                        onQty={(itemId, qty) => void changeReview(msg.id, { action: "update", itemId, quantity: qty })}
                        onRemove={(itemId) => void changeReview(msg.id, { action: "remove", itemId })}
                        onConfirm={() => confirmReview(msg.id, msg.orderReview!)} />
                    )}
                    {msg.checkoutForm && (
                      <CheckoutFormCard form={msg.checkoutForm} busy={cartBusy}
                        onSubmit={(info, method, total) => placeFromForm(msg.id, info, method, total)} />
                    )}
                    {msg.orderSummary && (
                      <OrderSummaryCard s={msg.orderSummary} busy={cartBusy}
                        onConfirm={() => void confirmSummary(msg.id, msg.orderSummary!)}
                        onEdit={() => editSummary(msg.id, msg.orderSummary!)} />
                    )}
                    {msg.placedOrder && <PlacedOrderCard o={msg.placedOrder} />}
                    {/* Follow-up */}
                    {msg.followUp && (
                      <div style={{ padding:"8px 13px", marginTop:6,
                        borderRadius:"4px 16px 16px 16px",
                        background:"linear-gradient(135deg,#fff5f9,#fde8f0)",
                        color:"#1a0a12", fontSize:"0.8rem", lineHeight:1.6,
                        boxShadow:"0 1px 4px rgba(176,48,112,0.08)" }}>
                        <RichText text={msg.followUp} />
                      </div>
                    )}
                    {/* Quick options */}
                    {msg.options && (
                      <div style={{ display:"flex", flexWrap:"wrap", gap:6, marginTop:9 }}>
                        {msg.options.map(opt => (
                          <button key={opt} className="chat-opt-btn" onClick={() => sendText(opt)} style={{
                            padding:"5px 11px", borderRadius:20, fontSize:"0.73rem",
                            border:"1.5px solid #c84078", background:"#fff",
                            color:"#c84078", cursor:"pointer", fontWeight:600,
                            transition:"all 0.15s", lineHeight:1.4,
                          }}>
                            {opt}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
                <span style={{ fontSize:"0.62rem", color:"#c0a0b0", marginTop:3,
                  paddingLeft:msg.from==="bot"?35:0, paddingRight:msg.from==="user"?35:0 }}>
                  {msg.time}
                </span>
              </div>
            ))}
            {typing && <TypingDots />}
            <div ref={bottomRef} />
          </div>

          {/* Input bar */}
          <div style={{ padding:"8px 12px 12px", display:"flex", gap:8, alignItems:"center" }}>
            {/* Image upload button */}
            <button onClick={() => fileRef.current?.click()}
              title="Tải ảnh sản phẩm"
              style={{ width:36, height:36, borderRadius:"50%", border:"1.5px solid #f0d0df",
                background:"#fff9fb", cursor:"pointer", flexShrink:0,
                display:"flex", alignItems:"center", justifyContent:"center",
                transition:"all 0.2s" }}
              onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.background="#fde8f0"; (e.currentTarget as HTMLButtonElement).style.borderColor="#c84078"; }}
              onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.background="#fff9fb"; (e.currentTarget as HTMLButtonElement).style.borderColor="#f0d0df"; }}
            >
              <ImagePlus size={16} color="#b03070" />
            </button>
            <input ref={fileRef} type="file" accept="image/*" style={{ display:"none" }} onChange={onFileChange} />

            <input
              ref={inputRef}
              type="text" value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={e => e.key==="Enter" && sendText(input)}
              placeholder="Nhắn tin tư vấn..."
              style={{ flex:1, border:"1.5px solid #f0d0df", borderRadius:22,
                padding:"9px 15px", fontSize:"0.81rem", outline:"none",
                background:"#fdf7f9", color:"#1a0a12", transition:"border-color 0.2s" }}
              onFocus={e => (e.target.style.borderColor="#c84078")}
              onBlur={e => (e.target.style.borderColor="#f0d0df")}
            />
            <button onClick={() => sendText(input)} disabled={!input.trim()||typing}
              style={{ width:36, height:36, borderRadius:"50%", border:"none", flexShrink:0,
                background:input.trim()&&!typing?"linear-gradient(135deg,#b03070,#d04070)":"#f0d0df",
                cursor:input.trim()&&!typing?"pointer":"not-allowed",
                display:"flex", alignItems:"center", justifyContent:"center",
                transition:"all 0.2s",
                boxShadow:input.trim()&&!typing?"0 2px 8px rgba(176,48,112,0.35)":"none" }}>
              <Send size={14} color={input.trim()&&!typing?"#fff":"#c0a0b0"} />
            </button>
          </div>
        </div>
      )}

      {/* Notification bubble */}
      {!open && showBubble && (
        <div style={{
          position: "fixed", bottom: 92, right: 20, zIndex: 998,
          background: "#fff", borderRadius: "16px 16px 4px 16px",
          padding: "10px 14px", maxWidth: 220,
          boxShadow: "0 4px 20px rgba(176,48,112,0.2)",
          border: "1px solid #f0d0df",
          animation: "chatSlide 0.3s ease-out",
        }}>
          <button
            onClick={() => setShowBubble(false)}
            style={{ position:"absolute", top:4, right:6, background:"none", border:"none",
              cursor:"pointer", color:"#cca0b8", fontSize:14, lineHeight:1, padding:0 }}
          >✕</button>
          <div style={{ display:"flex", alignItems:"center", gap:6, marginBottom:6 }}>
            <div style={{ width:24, height:24, borderRadius:"50%",
              background:"linear-gradient(135deg,#a02060,#d4607a)",
              display:"flex", alignItems:"center", justifyContent:"center", flexShrink:0 }}>
              <Sparkles size={12} color="#fff" />
            </div>
            <span style={{ fontSize:"0.75rem", fontWeight:800, color:"#a02060" }}>Lumi AI</span>
          </div>
          <p style={{ margin:0, fontSize:"0.76rem", color:"#2c1a24", lineHeight:1.5 }}>
            Xin chào! 🌸 Tôi là <strong>Lumi AI</strong> — tôi có thể giúp gì được cho bạn?
          </p>
          <button
            onClick={() => { setShowBubble(false); setOpen(true); }}
            style={{ marginTop:8, width:"100%", padding:"6px 0", borderRadius:20, border:"none",
              background:"linear-gradient(135deg,#b03070,#d4607a)", color:"#fff",
              fontSize:"0.72rem", fontWeight:700, cursor:"pointer" }}
          >
            Tư vấn ngay ✨
          </button>
        </div>
      )}

      {/* FAB */}
      <button
        className="chat-fab"
        onClick={() => {
          if (open) {
            closeChat();
          } else {
            setOpen(true);
          }
        }}
        aria-label="Chat tư vấn"
        style={{ position:"fixed", bottom:24, right:20, zIndex:1000,
          width:58, height:58, borderRadius:"50%",
          background:"linear-gradient(135deg,#a02060,#c8406e,#e06080)",
          border:"none", cursor:"pointer",
          display:"flex", alignItems:"center", justifyContent:"center",
          boxShadow:"0 4px 24px rgba(176,48,112,0.5)",
          transition:"transform 0.2s, box-shadow 0.2s",
          animation: open ? "none" : "chatPulse 2.5s infinite",
        }}
      >
        {open ? <X size={22} color="#fff"/> : <MessageCircle size={22} color="#fff"/>}
        {!open && unread > 0 && (
          <span style={{ position:"absolute", top:-2, right:-2,
            minWidth:18, height:18, borderRadius:9, padding:"0 4px",
            background:"#ef4444", border:"2.5px solid #fff",
            display:"flex", alignItems:"center", justifyContent:"center",
            fontSize:"0.62rem", color:"#fff", fontWeight:800, lineHeight:1 }}>
            {unread}
          </span>
        )}
      </button>
    </>
  );
}
