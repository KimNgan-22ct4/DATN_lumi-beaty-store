"use client";

import { useActionState, useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useToast } from "@/components/ui/toast-provider";
import { CheckCircle, CreditCard, Package, Truck } from "lucide-react";
import { placeOrderAction } from "@/app/actions/checkout";
import { formatCurrency, imageUrl } from "@/lib/utils";
import CITY_WARD_MAP_RAW from "@/data/vietnam-provinces-wards.json";
import { OrderInvoice, type InvoiceOrder } from "@/components/order/order-invoice";

const CITY_WARD_MAP = CITY_WARD_MAP_RAW as Record<string, string[]>;

type CartItem = {
  id: bigint;
  productName: string;
  variantName: string | null;
  sku: string | null;
  quantity: number;
  unitPrice: bigint;
  lineTotal: bigint;
  product: {
    slug: string;
    images: { path: string }[];
  };
};

type CheckoutFormProps = {
  user: { name: string; email: string; phone: string | null } | null;
  defaultAddress: {
    firstName: string;
    lastName: string | null;
    phone: string | null;
    email: string | null;
    city: string | null;
    state: string | null;
    addressLine1: string;
    addressLine2: string | null;
  } | null;
  cart: {
    id: bigint;
    items: CartItem[];
    subTotal: bigint;
    discountTotal: bigint;
    grandTotal: bigint;
    couponCode: string | null;
  };
};

type Step = "info" | "confirm" | "success";
type CapturedData = Record<string, string>;

const SHIPPING_THRESHOLD = 500_000n;

// Phải khớp shippingFee() trong lib/orders.ts: chuyển khoản hoặc đơn từ 500k -> miễn phí, còn lại 50.000đ
function getOrderTotals(cart: CheckoutFormProps["cart"], paymentMethod = "cod") {
  const subTotal = BigInt(cart.subTotal);
  const discountTotal = BigInt(cart.discountTotal);
  const freeShipping = paymentMethod === "bank" || subTotal >= SHIPPING_THRESHOLD;
  const shipping = freeShipping ? 0n : 50_000n;
  const total = subTotal - discountTotal + shipping;

  return { subTotal, discountTotal, shipping, total };
}

function paymentMethodLabel(method: string) {
  if (method === "bank") return "Chuyển khoản ngân hàng";
  return "Thanh toán khi nhận hàng (COD)";
}

function SummaryPanel({ cart, paymentMethod }: { cart: CheckoutFormProps["cart"]; paymentMethod?: string }) {
  const { subTotal, discountTotal, shipping, total } = getOrderTotals(cart, paymentMethod);
  const freeShipping = shipping === 0n;

  return (
    <div className="co-summary">
      <h2 className="co-summary__title">Đơn hàng của bạn</h2>
      <ul className="co-summary__items">
        {cart.items.map((item) => {
          const img = imageUrl(item.product.images[0]?.path);
          return (
            <li key={item.id.toString()} className="co-summary__item">
              <div className="co-summary__item-img" style={{ position: "relative" }}>
                {img ? <Image src={img} alt={item.productName} fill sizes="64px" /> : null}
                <span className="co-summary__item-qty">{item.quantity}</span>
              </div>
              <div className="co-summary__item-info">
                <span className="co-summary__item-name">{item.productName}</span>
                {item.variantName ? <span className="co-summary__item-variant">{item.variantName}</span> : null}
              </div>
              <span className="co-summary__item-price">{formatCurrency(item.lineTotal)}</span>
            </li>
          );
        })}
      </ul>

      <div className="co-summary__lines">
        <div className="co-summary__line">
          <span>Tạm tính</span>
          <span>{formatCurrency(subTotal)}</span>
        </div>
        {discountTotal > 0 ? (
          <div className="co-summary__line co-summary__line--disc">
            <span>Giảm {cart.couponCode ? `(${cart.couponCode})` : ""}</span>
            <span>-{formatCurrency(discountTotal)}</span>
          </div>
        ) : null}
        <div className="co-summary__line">
          <span>Vận chuyển</span>
          <span>{freeShipping ? <strong style={{ color: "#166534" }}>Miễn phí</strong> : formatCurrency(shipping)}</span>
        </div>
      </div>

      <div className="co-summary__total">
        <span>Tổng cộng</span>
        <strong className="co-summary__total-price">{formatCurrency(total)}</strong>
      </div>
      <p className="co-summary__vat">Giá đã bao gồm VAT (nếu có)</p>
    </div>
  );
}

// Reusable OrderInvoice component is imported from "@/components/order/order-invoice"

// Address data is imported dynamically from vietnam-provinces-wards.json

function normalizeOldCity(city: string | null): string {
  if (!city) return "";
  const clean = city.replace(/^(Tỉnh|Thành phố)\s+/g, "").trim();
  if (clean === "Quảng Nam") return "Quảng Ngãi";
  if (clean === "Yên Bái") return "Lào Cai";
  if (clean === "Hà Giang") return "Tuyên Quang";
  if (clean === "Bắc Kạn") return "Thái Nguyên";
  if (clean === "Vĩnh Phúc") return "Phú Thọ";
  if (clean === "Quảng Bình") return "Quảng Trị";
  if (clean === "Lâm Đồng") return "Đắk Nông";
  if (clean === "Bến Tre" || clean === "Trà Vinh") return "Vĩnh Long";
  if (clean === "Tiền Giang") return "Đồng Tháp";
  if (clean === "Bạc Liêu") return "Cà Mau";
  if (clean === "Thừa Thiên Huế") return "Huế";
  return clean;
}

export function CheckoutForm({ user, defaultAddress, cart: cartAtOpen }: CheckoutFormProps) {
  const router = useRouter();
  const { success: toastSuccess } = useToast();
  // Giữ giỏ hàng lúc mở trang: đặt hàng xong giỏ trên máy chủ đã trống, nhưng hóa đơn vẫn cần danh sách sản phẩm
  const [cart] = useState(cartAtOpen);
  const [step, setStep] = useState<Step>("info");
  const [orderResult, formAction, isPending] = useActionState(placeOrderAction, null);
  const [paymentMethod, setPaymentMethod] = useState("cod");
  const [capturedData, setCapturedData] = useState<CapturedData | null>(null);

  const [selectedCity, setSelectedCity] = useState<string>(() => {
    return normalizeOldCity(defaultAddress?.city ?? "");
  });
  const [selectedState, setSelectedState] = useState<string>(() => {
    const state = defaultAddress?.state ?? "";
    if (state === "Chon Tinh / Thanh pho truoc" || state === "Chọn Tỉnh / Thành phố trước") {
      return "";
    }
    return state;
  });

  const displayWards = selectedCity ? [...(CITY_WARD_MAP[selectedCity] ?? [])] : [];
  if (selectedState && !displayWards.includes(selectedState)) {
    displayWards.unshift(selectedState);
  }

  const freeShipping = BigInt(cart.subTotal) >= SHIPPING_THRESHOLD;

  useEffect(() => {
    if (!orderResult?.ok) return;
    void (async () => {
      await Promise.resolve();
      setStep("success");
      // Thông báo nổi như các sàn thương mại điện tử, khách ở lại trang và thấy ngay hóa đơn
      toastSuccess(
        orderResult.transferQr
          ? `Đặt hàng thành công! Quét mã QR để chuyển khoản cho đơn ${orderResult.orderNumber}`
          : `Đặt hàng thành công! Mã đơn ${orderResult.orderNumber}, bạn thanh toán khi nhận hàng`,
      );
      window.scrollTo({ top: 0, behavior: "smooth" });
    })();
  }, [orderResult, toastSuccess]);

  if (step === "success" && orderResult?.ok) {
    const shippingTotalValue = paymentMethod === "bank" ? 0n : freeShipping ? 0n : 50_000n;
    const grandTotalValue = BigInt(cart.subTotal) - BigInt(cart.discountTotal) + shippingTotalValue;
    const invoiceOrder: InvoiceOrder = {
      orderNumber: orderResult.orderNumber,
      placedAt: new Date(),
      customerName: [capturedData?.firstName, capturedData?.lastName].filter(Boolean).join(" "),
      customerPhone: capturedData?.phone || "",
      customerEmail: capturedData?.email || "",
      shippingAddress: {
        firstName: capturedData?.firstName || "",
        lastName: capturedData?.lastName || "",
        phone: capturedData?.phone || "",
        email: capturedData?.email || "",
        addressLine1: capturedData?.addressLine1 || "",
        addressLine2: capturedData?.addressLine2 || "",
        city: capturedData?.city || "",
        state: capturedData?.state || "",
      },
      paymentMethod: paymentMethod,
      paymentMethodLabel: paymentMethodLabel(paymentMethod),
      paymentStatus: "pending",
      subTotal: cart.subTotal,
      discountTotal: cart.discountTotal,
      shippingTotal: shippingTotalValue,
      grandTotal: grandTotalValue,
      couponCode: cart.couponCode,
      items: cart.items.map((item) => ({
        productName: item.productName,
        variantName: item.variantName,
        sku: item.sku,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        lineTotal: item.lineTotal,
      })),
    };

    return (
      <div className="co-success">
        <div className="co-success__icon"><CheckCircle size={56} /></div>
        <h1 className="co-success__title">Đặt hàng thành công!</h1>
        <p className="co-success__order">Mã đơn hàng: <strong>{orderResult.orderNumber}</strong></p>
        {paymentMethod === "bank" ? (
          <p className="co-success__msg">
            Vui lòng quét mã QR trên hóa đơn bằng ứng dụng ngân hàng để chuyển khoản. Số tiền và nội dung chuyển khoản
            đã có sẵn trong mã. Cửa hàng xác nhận đơn và giao hàng trong 2-5 ngày làm việc sau khi nhận được tiền.
          </p>
        ) : (
          <p className="co-success__msg">
            Cảm ơn bạn đã đặt hàng tại Lumi Beauty. Bạn thanh toán khi nhận hàng, đơn hàng sẽ được giao trong 2-5 ngày
            làm việc.
          </p>
        )}
        <div style={{ marginTop: "30px", marginBottom: "30px" }}>
          <OrderInvoice order={invoiceOrder} transferQr={orderResult.transferQr ?? null} />
        </div>
        <div className="co-success__actions">
          {user ? <button className="btn-primary" onClick={() => router.push(`/account?highlight=${orderResult.orderNumber}`)}>Xem đơn hàng</button> : null}
          <button className="btn-secondary" onClick={() => router.push("/shop")}>Tiếp tục mua sắm</button>
        </div>
      </div>
    );
  }

  if (cart.items.length === 0) {
    return (
      <div className="co-success">
        <div className="co-success__icon"><Package size={56} /></div>
        <h1 className="co-success__title">Giỏ hàng của bạn đang trống</h1>
        <p className="co-success__msg">Bạn thêm sản phẩm vào giỏ rồi quay lại để thanh toán nhé.</p>
        <div className="co-success__actions">
          <Link className="btn-primary" href="/shop">Tiếp tục mua sắm</Link>
        </div>
      </div>
    );
  }

  if (step === "confirm") {
    const d = capturedData ?? {};
    const billingLine = `${[d.firstName, d.lastName].filter(Boolean).join(" ")}${d.phone ? ` · ${d.phone}` : ""}${d.email ? ` · ${d.email}` : ""}\n${d.addressLine1 ?? ""}${d.addressLine2 ? `, ${d.addressLine2}` : ""}${d.city || d.state ? `\n${[d.city, d.state].filter(Boolean).join(", ")}` : ""}`;

    return (
      <div className="co-layout">
        <div className="co-main">
          <button className="co-back-btn" onClick={() => setStep("info")}>← Quay lại</button>
          <h1 className="co-title">Xác nhận đơn hàng</h1>
          <p className="co-sub">Vui lòng kiểm tra thông tin trước khi đặt hàng.</p>

          <div className="co-confirm-grid">
            <div className="co-confirm-section">
              <h3 className="co-confirm-section__title"><Package size={16} /> Thông tin thanh toán</h3>
              <p className="co-confirm-val" style={{ whiteSpace: "pre-line" }}>{billingLine}</p>
            </div>
            <div className="co-confirm-section">
              <h3 className="co-confirm-section__title"><Truck size={16} aria-hidden /> Vận chuyển</h3>
              <p className="co-confirm-val">{freeShipping || paymentMethod === "bank" ? "Miễn phí vận chuyển" : "Giao hàng tiêu chuẩn - 50.000đ"}</p>
            </div>
            <div className="co-confirm-section">
              <h3 className="co-confirm-section__title"><CreditCard size={16} /> Thanh toán</h3>
              <p className="co-confirm-val">{paymentMethodLabel(paymentMethod)}</p>
            </div>
          </div>

          <form action={formAction}>
            <input type="hidden" name="paymentMethod" value={paymentMethod} />
            {["firstName", "lastName", "phone", "email", "addressLine1", "addressLine2", "city", "state", "customerNote"].map((key) => (
              <input key={key} type="hidden" name={key} value={d[key] ?? ""} />
            ))}
            {orderResult && !orderResult.ok ? <div className="error-box" role="alert">{orderResult.message}</div> : null}
            <button type="submit" className="btn-primary btn-primary--full" disabled={isPending}>
              {isPending ? "Đang xử lý..." : "Đặt hàng ngay"}
            </button>
          </form>
        </div>
        <aside className="co-sidebar"><SummaryPanel cart={cart} paymentMethod={paymentMethod} /></aside>
      </div>
    );
  }

  return (
    <div className="co-layout">
      <div className="co-main">
        <h1 className="co-title">Thông tin thanh toán</h1>

        <form
          id="co-info-form"
          onSubmit={(e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            setCapturedData({
              firstName: String(fd.get("firstName") ?? ""),
              lastName: String(fd.get("lastName") ?? ""),
              phone: String(fd.get("phone") ?? ""),
              email: String(fd.get("email") ?? ""),
              addressLine1: String(fd.get("addressLine1") ?? ""),
              addressLine2: String(fd.get("addressLine2") ?? ""),
              city: String(fd.get("city") ?? ""),
              state: String(fd.get("state") ?? ""),
              customerNote: String(fd.get("customerNote") ?? ""),
            });
            setStep("confirm");
          }}
          className="co-form"
        >
          <div className="co-form-row">
            <div className="form-field">
              <label htmlFor="co-firstName">Họ *</label>
              <input id="co-firstName" name="firstName" className="form-input" defaultValue={defaultAddress?.firstName ?? user?.name.split(" ").slice(0, -1).join(" ") ?? ""} required autoComplete="given-name" />
            </div>
            <div className="form-field">
              <label htmlFor="co-lastName">Tên *</label>
              <input id="co-lastName" name="lastName" className="form-input" defaultValue={defaultAddress?.lastName ?? user?.name.split(" ").slice(-1)[0] ?? ""} required autoComplete="family-name" />
            </div>
          </div>

          <div className="co-form-row">
            <div className="form-field">
              <label htmlFor="co-phone">Số điện thoại *</label>
              <input id="co-phone" name="phone" type="tel" className="form-input" defaultValue={defaultAddress?.phone ?? user?.phone ?? ""} placeholder="0901 234 567" required autoComplete="tel" />
            </div>
            <div className="form-field">
              <label htmlFor="co-email">Email *</label>
              <input id="co-email" name="email" type="email" className="form-input" defaultValue={defaultAddress?.email ?? user?.email ?? ""} required autoComplete="email" />
            </div>
          </div>

          <div className="co-form-section-title">Địa chỉ giao hàng</div>

          <div className="form-field">
            <label htmlFor="co-address">Địa chỉ cụ thể *</label>
            <input id="co-address" name="addressLine1" className="form-input" defaultValue={defaultAddress?.addressLine1 ?? ""} placeholder="Số nhà, tên đường, phường/xã" required autoComplete="address-line1" />
          </div>

          <div className="form-field">
            <label htmlFor="co-address2">Địa chỉ bổ sung</label>
            <input id="co-address2" name="addressLine2" className="form-input" defaultValue={defaultAddress?.addressLine2 ?? ""} placeholder="Tòa nhà, tầng, cửa hàng..." autoComplete="address-line2" />
          </div>

          <div className="co-form-row">
            <div className="form-field">
              <label htmlFor="co-city">Tỉnh / Thành phố *</label>
              <select
                id="co-city"
                name="city"
                className="form-input"
                required
                autoComplete="address-level1"
                value={selectedCity}
                onChange={(e) => {
                  setSelectedCity(e.target.value);
                  setSelectedState("");
                }}
              >
                <option value="" disabled>Chọn Tỉnh / Thành phố</option>
                {Object.keys(CITY_WARD_MAP).map((city) => (
                  <option key={city} value={city}>{city}</option>
                ))}
              </select>
            </div>
            <div className="form-field">
              <label htmlFor="co-state">Xã / Phường *</label>
              <select
                id="co-state"
                name="state"
                className="form-input"
                required
                autoComplete="address-level2"
                value={selectedState}
                disabled={!selectedCity}
                onChange={(e) => setSelectedState(e.target.value)}
              >
                {!selectedCity ? (
                  <option value="" disabled>Chọn Tỉnh / Thành phố trước</option>
                ) : (
                  <option value="" disabled>Chọn Xã / Phường</option>
                )}
                {displayWards.map((ward) => (
                  <option key={ward} value={ward}>{ward}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="form-field">
            <label htmlFor="co-note">Ghi chú đơn hàng (tùy chọn)</label>
            <textarea id="co-note" name="customerNote" className="form-input" rows={3} placeholder="Hướng dẫn giao hàng, yêu cầu đặc biệt..." />
          </div>

          <div className="co-form-section-title">Phương thức thanh toán</div>

          <div className="co-payment-methods" role="radiogroup" aria-label="Phương thức thanh toán">
            <label className={`co-payment-opt ${paymentMethod === "cod" ? "is-selected" : ""}`}>
              <input type="radio" name="paymentMethodSel" value="cod" checked={paymentMethod === "cod"} onChange={() => setPaymentMethod("cod")} />
              <div className="co-payment-opt__icon"><Package size={22} /></div>
              <div className="co-payment-opt__info">
                <strong>Thanh toán khi nhận hàng (COD)</strong>
                <span>Trả tiền mặt hoặc chuyển khoản khi nhận được hàng</span>
              </div>
            </label>

            <label className={`co-payment-opt ${paymentMethod === "bank" ? "is-selected" : ""}`}>
              <input type="radio" name="paymentMethodSel" value="bank" checked={paymentMethod === "bank"} onChange={() => setPaymentMethod("bank")} />
              <div className="co-payment-opt__icon"><CreditCard size={22} /></div>
              <div className="co-payment-opt__info">
                <strong>Chuyển khoản ngân hàng</strong>
                <span>Thanh toán trước qua tài khoản ngân hàng (Miễn phí vận chuyển)</span>
              </div>
            </label>
          </div>

          <button type="submit" className="btn-primary btn-primary--full">Tiếp tục</button>
        </form>
      </div>

      <aside className="co-sidebar"><SummaryPanel cart={cart} paymentMethod={paymentMethod} /></aside>
    </div>
  );
}
