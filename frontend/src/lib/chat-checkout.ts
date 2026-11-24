// Thanh toán ngay trong khung chat (giai đoạn 2): điền địa chỉ -> xem tóm tắt đơn -> bấm Xác nhận -> tạo đơn.
// Đơn chỉ được tạo khi khách bấm nút xác nhận, kèm mã xác nhận ký bằng AUTH_SECRET gắn với đúng giỏ hàng,
// địa chỉ, phương thức thanh toán và tổng tiền lúc xem tóm tắt (đổi giỏ / sửa địa chỉ -> mã hết hiệu lực).
import { createHmac, timingSafeEqual } from "crypto";
import { getCurrentUser, getUserWithAddress } from "@/lib/auth";
import { getChatCart, type ChatCart } from "@/lib/chat-cart";
import { placeOrder, shippingFee, paymentMethodLabelOf } from "@/lib/orders";
import { contactInfoSchema, type ContactInfoInput } from "@/lib/validation";
import { orderTransferQr } from "@/lib/vietqr";

const CONFIRM_TTL_MS = 15 * 60 * 1000;

export type CheckoutInfo = Pick<ContactInfoInput,
  "firstName" | "lastName" | "phone" | "email" | "addressLine1" | "addressLine2" | "city" | "state" | "customerNote">;

export type CheckoutStart = {
  prefill: CheckoutInfo;
  loggedIn: boolean;
  cart: ChatCart;
};

export type OrderSummary = {
  info: CheckoutInfo;
  paymentMethod: "cod" | "bank";
  paymentLabel: string;
  items: ChatCart["items"];
  subTotal: number;
  discountTotal: number;
  shippingTotal: number;
  grandTotal: number;
  addressText: string;
  token: string;
  expiresAt: number;
};

export type PlacedOrder = {
  orderNumber: string;
  grandTotal: number;
  paymentMethod: "cod" | "bank";
  paymentLabel: string;
  accountUrl?: string;
  transfer?: { dataUrl: string; content: string; amount: number; bankName: string; accountNo: string; accountName: string };
  // Dữ liệu in hóa đơn trong chat (tùy chọn: tin nhắn cũ lưu ở trình duyệt có thể chưa có)
  placedAt?: string;
  info?: CheckoutInfo;
  items?: ChatCart["items"];
  subTotal?: number;
  discountTotal?: number;
  shippingTotal?: number;
};

export type CheckoutResult<T> = { ok: true; data: T } | { ok: false; message: string; summary?: OrderSummary };

function secret() {
  return process.env.AUTH_SECRET || "dev-only-lumi-beauty-fallback-do-not-use-in-production";
}

const EMPTY_INFO: CheckoutInfo = {
  firstName: "", lastName: "", phone: "", email: "", addressLine1: "", addressLine2: "", city: "", state: "", customerNote: "",
};

/** Bắt đầu thanh toán: giỏ hàng + thông tin điền sẵn (người đã đăng nhập: tên, email, SĐT, địa chỉ mặc định) */
export async function startCheckout(): Promise<CheckoutStart> {
  const cart = await getChatCart();
  const user = await getCurrentUser();
  if (!user) return { prefill: EMPTY_INFO, loggedIn: false, cart };
  const data = await getUserWithAddress(user.id);
  const a = data?.defaultAddr;
  const [first, ...rest] = (user.name ?? "").trim().split(/\s+/);
  return {
    loggedIn: true,
    cart,
    prefill: {
      firstName: a?.firstName ?? first ?? "",
      lastName: a ? a.lastName ?? "" : rest.join(" "),
      phone: a?.phone ?? user.phone ?? "",
      email: a?.email ?? user.email ?? "",
      addressLine1: a?.addressLine1 ?? "",
      addressLine2: a?.addressLine2 ?? "",
      city: a?.city ?? "",
      state: a?.state ?? "",
      customerNote: "",
    },
  };
}

function validate(rawInfo: unknown, rawMethod: unknown): { ok: true; info: CheckoutInfo; method: "cod" | "bank" } | { ok: false; message: string } {
  const method = rawMethod === "bank" ? "bank" : rawMethod === "cod" ? "cod" : null;
  if (!method) return { ok: false, message: "Vui lòng chọn phương thức thanh toán." };
  const parsed = contactInfoSchema.safeParse(rawInfo ?? {});
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Thông tin giao hàng chưa hợp lệ." };
  const p = parsed.data;
  return {
    ok: true,
    method,
    info: {
      firstName: p.firstName, lastName: p.lastName, phone: p.phone, email: p.email, addressLine1: p.addressLine1,
      addressLine2: p.addressLine2, city: p.city, state: p.state, customerNote: p.customerNote,
    },
  };
}

/** Dấu vân tay của đơn sắp đặt: đổi bất kỳ món, số lượng, giá, địa chỉ hay phương thức -> khác */
function fingerprint(cart: ChatCart, info: CheckoutInfo, method: string, grandTotal: number) {
  const items = cart.items.map((i) => `${i.id}:${i.quantity}:${i.lineTotal}`).join(",");
  return JSON.stringify([items, cart.subTotal, cart.discountTotal, method, grandTotal, info]);
}

function sign(fp: string, expiresAt: number) {
  return createHmac("sha256", secret()).update(`${expiresAt}|${fp}`).digest("hex");
}

function buildSummary(cart: ChatCart, info: CheckoutInfo, method: "cod" | "bank"): OrderSummary {
  const shipping = Number(shippingFee(BigInt(cart.subTotal), method));
  const grandTotal = cart.subTotal - cart.discountTotal + shipping;
  const expiresAt = Date.now() + CONFIRM_TTL_MS;
  const name = [info.firstName, info.lastName].filter(Boolean).join(" ");
  return {
    info,
    paymentMethod: method,
    paymentLabel: paymentMethodLabelOf(method),
    items: cart.items,
    subTotal: cart.subTotal,
    discountTotal: cart.discountTotal,
    shippingTotal: shipping,
    grandTotal,
    addressText: `${name} · ${info.phone}\n${[info.addressLine1, info.addressLine2, info.state, info.city].filter(Boolean).join(", ")}`,
    token: `${expiresAt}.${sign(fingerprint(cart, info, method, grandTotal), expiresAt)}`,
    expiresAt,
  };
}

/** Bước "Xem lại đơn": kiểm tra thông tin, tính phí ship / tổng tiền, tạo mã xác nhận */
export async function prepareOrder(rawInfo: unknown, rawMethod: unknown): Promise<CheckoutResult<OrderSummary>> {
  const v = validate(rawInfo, rawMethod);
  if (!v.ok) return v;
  const cart = await getChatCart();
  if (!cart.items.length) return { ok: false, message: "Giỏ hàng đang trống." };
  return { ok: true, data: buildSummary(cart, v.info, v.method) };
}

/** Bước "Đặt hàng": chỉ tạo đơn khi mã xác nhận còn hạn và khớp đúng giỏ hàng + thông tin lúc xem lại */
export async function confirmOrder(rawInfo: unknown, rawMethod: unknown, token: unknown): Promise<CheckoutResult<PlacedOrder>> {
  const v = validate(rawInfo, rawMethod);
  if (!v.ok) return v;
  const [expRaw, mac] = String(token ?? "").split(".");
  const expiresAt = Number(expRaw);
  const cart = await getChatCart();
  if (!cart.items.length) return { ok: false, message: "Giỏ hàng đang trống (có thể đơn đã được đặt rồi)." };

  const fresh = buildSummary(cart, v.info, v.method);
  if (!expiresAt || !mac || Date.now() > expiresAt) {
    return { ok: false, message: "Phiên xác nhận đã hết hạn, bạn xem lại đơn và bấm Đặt hàng lần nữa nhé.", summary: fresh };
  }
  const expected = Buffer.from(sign(fingerprint(cart, v.info, v.method, fresh.grandTotal), expiresAt), "hex");
  const got = Buffer.from(mac, "hex");
  if (expected.length !== got.length || !timingSafeEqual(expected, got)) {
    return { ok: false, message: "Giỏ hàng hoặc thông tin giao hàng vừa thay đổi. Bạn xem lại tóm tắt mới rồi bấm Đặt hàng nhé.", summary: fresh };
  }

  const result = await placeOrder({ ...v.info }, v.method);
  if (!result.ok) return { ok: false, message: result.message };

  const user = await getCurrentUser();
  const placed: PlacedOrder = {
    orderNumber: result.orderNumber,
    grandTotal: fresh.grandTotal,
    paymentMethod: v.method,
    paymentLabel: paymentMethodLabelOf(v.method),
    accountUrl: user ? `/account?highlight=${encodeURIComponent(result.orderNumber)}` : undefined,
    placedAt: new Date().toISOString(),
    info: v.info,
    items: fresh.items,
    subTotal: fresh.subTotal,
    discountTotal: fresh.discountTotal,
    shippingTotal: fresh.shippingTotal,
  };
  if (v.method === "bank") {
    const qr = await orderTransferQr(fresh.grandTotal, result.orderNumber);
    placed.transfer = {
      dataUrl: qr.dataUrl, content: qr.content, amount: qr.amount,
      bankName: qr.bankName, accountNo: qr.accountNo, accountName: qr.accountName,
    };
  }
  return { ok: true, data: placed };
}

