import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { formatCurrency } from "@/lib/utils";
import { AdminOrderDetailStatusForm } from "@/components/admin/admin-order-detail-status-form";
import { AdminOrderInvoiceButton } from "@/components/admin/admin-order-invoice-button";
import type { InvoiceOrder } from "@/components/order/order-invoice";

type AddressPayload = {
  firstName?: string;
  lastName?: string;
  email?: string;
  phone?: string;
  addressLine1?: string;
  addressLine2?: string;
  city?: string;
  state?: string;
  countryCode?: string;
  first_name?: string;
  last_name?: string;
  address_line1?: string;
  address_line2?: string;
  country_code?: string;
};

function formatDateTime(value: Date | null) {
  if (!value) return "-";
  return new Intl.DateTimeFormat("vi-VN", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

function readAddress(value: unknown): AddressPayload | null {
  if (!value || typeof value !== "object") return null;
  return value as AddressPayload;
}

function pickText(...values: Array<string | null | undefined>) {
  return values.find((value) => value && value.trim())?.trim() ?? "";
}

function fullName(address: AddressPayload | null, fallback: string | null) {
  const name = [
    pickText(address?.firstName, address?.first_name),
    pickText(address?.lastName, address?.last_name),
  ].filter(Boolean).join(" ").trim();

  return name || fallback || "Khách hàng";
}

function addressLines(address: AddressPayload | null) {
  if (!address) return ["Chưa có địa chỉ giao hàng."];

  const countryCode = pickText(address.countryCode, address.country_code);
  const country = countryCode && countryCode.toUpperCase() !== "VN" ? countryCode : "";

  return [
    pickText(address.addressLine1, address.address_line1),
    pickText(address.addressLine2, address.address_line2),
    [address.city, address.state].filter(Boolean).join(", "),
    country,
  ].filter((line): line is string => Boolean(line && line.trim()));
}

function normalizePaymentLabel(label: string | null, code: string | null) {
  const value = label || code || "-";
  const lower = value.toLowerCase();

  if (lower.includes("cod") || lower.includes("cash")) return "Thanh toán khi nhận hàng (COD)";
  if (lower.includes("bank") || lower.includes("transfer") || lower.includes("chuy") || lower.includes("kho")) {
    return "Chuyển khoản ngân hàng";
  }

  return value;
}

function normalizeShippingLabel(label: string | null, code: string | null) {
  const value = label || code || "-";
  const lower = value.toLowerCase();

  if (lower.includes("free") || lower.includes("mien") || lower.includes("phí") || (lower.includes("mi") && lower.includes("ph"))) {
    return "Miễn phí vận chuyển";
  }
  if (lower.includes("express") || lower.includes("fast") || lower.includes("nhanh")) return "Giao hàng nhanh";
  if (lower.includes("standard") || lower.includes("tiêu") || lower.includes("tieu")) return "Giao hàng tiêu chuẩn";

  return value;
}

function statusLabel(value: string) {
  const labels: Record<string, string> = {
    pending: "Chờ xử lý",
    confirmed: "Đã xác nhận",
    processing: "Đang chuẩn bị",
    shipped: "Đang giao",
    delivered: "Đã giao",
    cancelled: "Đã hủy",
    paid: "Đã thanh toán",
    unpaid: "Chưa thanh toán",
    refunded: "Đã hoàn tiền",
    unfulfilled: "Chưa giao",
    fulfilled: "Đã giao",
  };
  return labels[value] ?? value;
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const order = await prisma.order.findUnique({
    where: { id: BigInt(id) },
    select: { orderNumber: true },
  });
  return { title: order ? `Đơn hàng ${order.orderNumber} - Admin` : "Chi tiết đơn hàng - Admin" };
}

export default async function AdminOrderDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const order = await prisma.order.findUnique({
    where: { id: BigInt(id) },
    include: {
      user: { select: { id: true, name: true, email: true, phone: true } },
      items: {
        include: {
          product: { select: { slug: true } },
          variant: { select: { title: true, sku: true } },
        },
        orderBy: { id: "asc" },
      },
    },
  });

  if (!order) notFound();

  const shippingAddress = readAddress(order.shippingAddress);
  const billingAddress = readAddress(order.billingAddress);
  const customerName = fullName(shippingAddress ?? billingAddress, order.user?.name ?? order.customerEmail);
  const customerEmail = order.customerEmail ?? order.user?.email ?? shippingAddress?.email ?? "-";
  const customerPhone = order.customerPhone ?? order.user?.phone ?? shippingAddress?.phone ?? "-";
  const accountLabel = order.user ? `#${order.user.id.toString()}` : "Khách vãng lai";

  // Map order database schema to InvoiceOrder shape for admin display
  const invoiceOrder: InvoiceOrder = {
    orderNumber: order.orderNumber,
    placedAt: order.placedAt || order.createdAt,
    customerEmail: customerEmail,
    customerPhone: customerPhone,
    shippingAddress: shippingAddress ? {
      firstName: shippingAddress.firstName || shippingAddress.first_name || "",
      lastName: shippingAddress.lastName || shippingAddress.last_name || "",
      phone: shippingAddress.phone || "",
      email: shippingAddress.email || "",
      addressLine1: shippingAddress.addressLine1 || shippingAddress.address_line1 || "",
      addressLine2: shippingAddress.addressLine2 || shippingAddress.address_line2 || "",
      city: shippingAddress.city || "",
      state: shippingAddress.state || "",
    } : null,
    billingAddress: billingAddress ? {
      firstName: billingAddress.firstName || billingAddress.first_name || "",
      lastName: billingAddress.lastName || billingAddress.last_name || "",
      phone: billingAddress.phone || "",
      email: billingAddress.email || "",
      addressLine1: billingAddress.addressLine1 || billingAddress.address_line1 || "",
      addressLine2: billingAddress.addressLine2 || billingAddress.address_line2 || "",
      city: billingAddress.city || "",
      state: billingAddress.state || "",
    } : null,
    paymentMethod: order.paymentMethod,
    paymentMethodLabel: order.paymentMethodLabel,
    paymentStatus: order.paymentStatus,
    subTotal: order.subTotal,
    discountTotal: order.discountTotal,
    shippingTotal: order.shippingTotal,
    grandTotal: order.grandTotal,
    couponCode: order.couponCode,
    items: (order.items || []).map((item) => ({
      id: item.id,
      productName: item.productName,
      variantName: item.variantName || item.variant?.title || null,
      sku: item.sku || item.variant?.sku || null,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      lineTotal: item.lineTotal,
    })),
  };

  return (
    <div className="grid gap-6">
      <section className="admin-detail-header">
        <div>
          <span className="marketing-text">Chi tiết đơn hàng</span>
          <h1 className="section-title">{order.orderNumber}</h1>
        </div>
        <div style={{ display: "flex", gap: "10px", alignItems: "center" }} className="invoice-no-print">
          <AdminOrderInvoiceButton order={invoiceOrder} />
          <Link className="btn-ghost" href="/admin/orders">Quay lại danh sách</Link>
        </div>
      </section>

      <div className="admin-detail-grid">
        <section className="panel p-6 admin-detail-panel">
          <h2>Thông tin đơn hàng</h2>
          <div className="admin-info-list">
            <div className="admin-info-row">
              <span>Ngày đặt</span>
              <strong>{formatDateTime(order.placedAt ?? order.createdAt)}</strong>
            </div>
            <div className="admin-info-row">
              <span>Ngày tạo</span>
              <strong>{formatDateTime(order.createdAt ?? order.placedAt)}</strong>
            </div>
            <div className="admin-info-row">
              <span>Thanh toán</span>
              <strong>{normalizePaymentLabel(order.paymentMethodLabel, order.paymentMethod)}</strong>
            </div>
            <div className="admin-info-row">
              <span>Giao hàng</span>
              <strong>{normalizeShippingLabel(order.shippingMethodLabel, order.shippingMethod)}</strong>
            </div>
            <div className="admin-info-row admin-info-row--stack">
              <span>Ghi chú</span>
              <strong>{order.customerNote || "Không có ghi chú"}</strong>
            </div>
          </div>
        </section>

        <section className="panel p-6 admin-detail-panel">
          <h2>Thông tin khách hàng</h2>
          <div className="admin-info-list">
            <div className="admin-info-row">
              <span>Khách hàng</span>
              <strong>{customerName}</strong>
            </div>
            <div className="admin-info-row">
              <span>Email</span>
              <strong>{customerEmail}</strong>
            </div>
            <div className="admin-info-row">
              <span>Điện thoại</span>
              <strong>{customerPhone}</strong>
            </div>
            <div className="admin-info-row">
              <span>Tài khoản</span>
              <strong>{accountLabel}</strong>
            </div>
          </div>
        </section>
      </div>

      <div className="admin-status-strip">
        <span className="badge badge--gray">Đơn hàng: {statusLabel(order.status)}</span>
        <span className="badge badge--green">Thanh toán: {statusLabel(order.paymentStatus)}</span>
        <span className="badge badge--gray">Giao hàng: {statusLabel(order.fulfillmentStatus)}</span>
      </div>

      <AdminOrderDetailStatusForm
        order={{
          id: order.id,
          status: order.status,
          paymentStatus: order.paymentStatus,
          fulfillmentStatus: order.fulfillmentStatus,
        }}
      />

      <section className="panel p-6 admin-detail-panel">
        <h2>Sản phẩm đã đặt</h2>
        <table className="admin-table">
          <thead>
            <tr>
              <th>Sản phẩm</th>
              <th>SKU</th>
              <th>Số lượng</th>
              <th>Đơn giá</th>
              <th>Thành tiền</th>
            </tr>
          </thead>
          <tbody>
            {order.items.map((item) => (
              <tr key={item.id.toString()}>
                <td>
                  <div className="admin-order-number">{item.productName}</div>
                  {item.variantName || item.variant?.title ? (
                    <div className="admin-order-email">{item.variantName || item.variant?.title}</div>
                  ) : null}
                  {item.product?.slug ? (
                    <Link href={`/product/${item.product.slug}`} target="_blank" className="admin-inline-link">
                      Xem sản phẩm
                    </Link>
                  ) : null}
                </td>
                <td>{item.sku || item.variant?.sku || "-"}</td>
                <td>{item.quantity}</td>
                <td>{formatCurrency(item.unitPrice)}</td>
                <td><strong>{formatCurrency(item.lineTotal)}</strong></td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <div className="admin-detail-grid">
        <section className="panel p-6 admin-detail-panel">
          <h2>Địa chỉ giao hàng</h2>
          <address className="admin-address">
            {addressLines(shippingAddress).map((line) => <span key={line}>{line}</span>)}
          </address>
        </section>

        <section className="panel p-6 admin-detail-panel">
          <h2>Tổng thanh toán</h2>
          <div className="admin-order-summary">
            <div>
              <span>Tạm tính</span>
              <strong>{formatCurrency(order.subTotal)}</strong>
            </div>
            <div>
              <span>Giảm giá</span>
              <strong>{formatCurrency(order.discountTotal)}</strong>
            </div>
            <div>
              <span>Phí giao hàng</span>
              <strong>{formatCurrency(order.shippingTotal)}</strong>
            </div>
            <div className="admin-order-summary__total">
              <span>Tổng cộng</span>
              <strong>{formatCurrency(order.grandTotal)}</strong>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
