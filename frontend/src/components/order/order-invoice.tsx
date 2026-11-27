"use client";

import Image from "next/image";
import { useRef } from "react";
import { formatCurrency } from "@/lib/utils";
import { formatAddress, numberToVietnameseWords } from "@/lib/invoice";

type InvoiceAddress = {
  firstName: string;
  lastName?: string | null;
  phone?: string | null;
  email?: string | null;
  addressLine1: string;
  addressLine2?: string | null;
  city?: string | null;
  state?: string | null;
};

type InvoiceItem = {
  id?: string | bigint;
  productName: string;
  variantName?: string | null;
  sku?: string | null;
  quantity: number;
  unitPrice: bigint | number;
  lineTotal: bigint | number;
};

export type InvoiceOrder = {
  orderNumber: string;
  placedAt?: Date | string | null;
  createdAt?: Date | string | null;
  customerName?: string;
  customerPhone?: string;
  customerEmail?: string;
  shippingAddress?: InvoiceAddress | any | null;
  billingAddress?: InvoiceAddress | any | null;
  paymentMethod?: string | null;
  paymentMethodLabel?: string | null;
  paymentStatus?: string;
  subTotal: bigint | number;
  discountTotal: bigint | number;
  shippingTotal: bigint | number;
  grandTotal: bigint | number;
  couponCode?: string | null;
  items: InvoiceItem[];
};

/** Mã VietQR riêng của đơn (có sẵn số tiền và nội dung chuyển khoản) */
export type InvoiceTransferQr = {
  dataUrl: string;
  content: string;
  amount: number;
  bankName: string;
  accountNo: string;
  accountName?: string;
};

export function OrderInvoice({ order, transferQr }: { order: InvoiceOrder; transferQr?: InvoiceTransferQr | null }) {
  const printRef = useRef<HTMLDivElement>(null);

  const placedDate = order.placedAt || order.createdAt || new Date();
  const dateStr = new Intl.DateTimeFormat("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(new Date(placedDate));

  const items = order.items || [];
  
  // Format customer details
  const addr = order.shippingAddress || order.billingAddress || null;
  const customerName = order.customerName || (addr ? [addr.firstName || addr.first_name, addr.lastName || addr.last_name].filter(Boolean).join(" ") : "") || "Khách hàng";
  const customerPhone = order.customerPhone || addr?.phone || "—";
  const customerAddress = formatAddress(addr);

  // Normalize payment method label
  const method = (order.paymentMethodLabel || order.paymentMethod || "cod").toLowerCase();
  const isBankTransfer = method.includes("bank") || method.includes("chuyen") || method.includes("chuyển") || method.includes("khoan") || method.includes("khoản");
  const pmLabel = isBankTransfer ? "Chuyển khoản ngân hàng" : "Thanh toán khi nhận hàng (COD)";

  const isPaid = (order.paymentStatus || "").toLowerCase() === "paid";
  const payStatusLabel = isPaid ? "Đã thanh toán" : "Chờ thanh toán";

  const totalWords = numberToVietnameseWords(order.grandTotal);

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="invoice-wrapper">
      {/* Styles for printing only the invoice */}
      <style jsx global>{`
        @media print {
          body * {
            visibility: hidden !important;
          }
          .printable-invoice-area, .printable-invoice-area * {
            visibility: visible !important;
          }
          .printable-invoice-area {
            position: absolute !important;
            left: 0 !important;
            top: 0 !important;
            width: 100% !important;
            margin: 0 !important;
            padding: 0 !important;
            box-shadow: none !important;
            border: none !important;
          }
          .invoice-no-print {
            display: none !important;
          }
        }
      `}</style>

      <div className="invoice-no-print" style={{ display: "flex", justifyContent: "flex-end", marginBottom: "15px" }}>
        <button onClick={handlePrint} className="btn-primary" style={{ display: "flex", alignItems: "center", gap: "8px", background: "#be185d", borderColor: "#be185d" }}>
          🖨️ In hóa đơn
        </button>
      </div>

      <div 
        ref={printRef} 
        className="printable-invoice-area"
        style={{
          border: "1.5px solid #be185d",
          borderRadius: "8px",
          padding: "20px",
          backgroundColor: "#ffffff",
          color: "#1f2937",
          fontFamily: "'Times New Roman', Times, serif",
          boxShadow: "0 4px 6px -1px rgba(0, 0, 0, 0.05)",
          maxWidth: "600px",
          margin: "0 auto",
          overflow: "hidden",
        }}
      >
        {/* Header Store Info Banner (Spans edge-to-edge) */}
        <div style={{ 
          backgroundColor: "#be185d", 
          color: "#ffffff", 
          padding: "15px 20px", 
          margin: "-20px -20px 20px -20px", 
          borderRadius: "6px 6px 0 0", 
          textAlign: "center" 
        }}>
          <h2 style={{ color: "#ffffff", margin: "0 0 6px 0", fontSize: "16px", fontWeight: "bold", textTransform: "uppercase", letterSpacing: "0.5px" }}>
            CỬA HÀNG MỸ PHẨM LUMI BEAUTY
          </h2>
          <p style={{ margin: "3px 0", fontSize: "12px", opacity: 0.9 }}>
            <strong>Địa chỉ:</strong> 566 Núi Thành, Q. Hải Châu, TP. Đà Nẵng
          </p>
          <p style={{ margin: "3px 0", fontSize: "12px", opacity: 0.9 }}>
            <strong>Điện thoại:</strong> 0935.123.456 | <strong>Email:</strong> lumibeauty@example.com | <strong>MST:</strong> 0401234567
          </p>
        </div>

        {/* Title */}
        <div style={{ textAlign: "center", marginBottom: "15px" }}>
          <h1 style={{ color: "#be185d", fontSize: "19px", fontWeight: "bold", margin: "0 0 4px 0", letterSpacing: "1px" }}>
            HÓA ĐƠN BÁN HÀNG
          </h1>
          <div style={{ display: "flex", justifyContent: "center", gap: "15px", fontSize: "12px", color: "#4b5563" }}>
            <span><strong>Số:</strong> HD-{order.orderNumber}</span>
            <span><strong>Ngày:</strong> {dateStr}</span>
          </div>
        </div>

        {/* Customer Information Box */}
        <div 
          style={{
            border: "1px solid #be185d",
            borderRadius: "6px",
            backgroundColor: "#fff1f2",
            padding: "10px 15px",
            marginBottom: "15px",
          }}
        >
          <h3 style={{ color: "#be185d", fontSize: "12px", margin: "0 0 8px 0", textTransform: "uppercase", letterSpacing: "0.5px", borderBottom: "1px solid #be185d", paddingBottom: "4px" }}>
            Thông tin khách hàng
          </h3>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px 15px", fontSize: "12px" }}>
            <div>
              <p style={{ margin: "2px 0" }}><strong>Họ và tên:</strong> {customerName}</p>
              <p style={{ margin: "2px 0" }}><strong>Điện thoại:</strong> {customerPhone}</p>
              <p style={{ margin: "2px 0" }}><strong>Địa chỉ giao:</strong> {customerAddress}</p>
            </div>
            <div>
              <p style={{ margin: "2px 0" }}><strong>Hình thức TT:</strong> {pmLabel}</p>
              <p style={{ margin: "2px 0" }}>
                <strong>Trạng thái:</strong> <span style={{ color: isPaid ? "#166534" : "#be185d", fontWeight: "bold" }}>{payStatusLabel}</span>
              </p>
            </div>
          </div>
        </div>

        {/* Products Table */}
        <table 
          style={{
            width: "100%",
            borderCollapse: "collapse",
            marginBottom: "15px",
            fontSize: "12px",
          }}
        >
          <thead>
            <tr style={{ backgroundColor: "#be185d", color: "#ffffff" }}>
              <th style={{ border: "1px solid #be185d", padding: "6px 4px", width: "40px", textAlign: "center" }}>STT</th>
              <th style={{ border: "1px solid #be185d", padding: "6px 8px", textAlign: "left" }}>Tên sản phẩm</th>
              <th style={{ border: "1px solid #be185d", padding: "6px 4px", width: "50px", textAlign: "center" }}>SL</th>
              <th style={{ border: "1px solid #be185d", padding: "6px 8px", width: "100px", textAlign: "right" }}>Đơn giá</th>
              <th style={{ border: "1px solid #be185d", padding: "6px 8px", width: "110px", textAlign: "right" }}>Thành tiền</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item, idx) => (
              <tr key={item.id?.toString() || idx} style={{ backgroundColor: idx % 2 === 0 ? "#ffffff" : "#fff1f2" }}>
                <td style={{ border: "1px solid #be185d", padding: "6px", textAlign: "center" }}>{idx + 1}</td>
                <td style={{ border: "1px solid #be185d", padding: "6px" }}>
                  <strong>{item.productName}</strong>
                  {item.variantName ? <span style={{ display: "block", fontSize: "11px", color: "#6b7280", marginTop: "1px" }}>{item.variantName}</span> : null}
                  {item.sku ? <span style={{ display: "block", fontSize: "10px", color: "#9ca3af" }}>SKU: {item.sku}</span> : null}
                </td>
                <td style={{ border: "1px solid #be185d", padding: "6px", textAlign: "center" }}>{item.quantity}</td>
                <td style={{ border: "1px solid #be185d", padding: "6px", textAlign: "right" }}>{formatCurrency(item.unitPrice)}</td>
                <td style={{ border: "1px solid #be185d", padding: "6px", textAlign: "right", fontWeight: "bold" }}>{formatCurrency(item.lineTotal)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        {/* Phần cuối: mã QR (chỉ đơn chuyển khoản) bên trái, tổng tiền bên phải. Đơn COD không có QR */}
        <div style={{ display: "flex", justifyContent: isBankTransfer ? "space-between" : "flex-end", alignItems: "flex-start", marginBottom: "15px", gap: "20px" }}>
          {isBankTransfer ? (
            <div style={{ display: "flex", gap: "10px", alignItems: "flex-start" }}>
              <div style={{ border: "1px solid #be185d", borderRadius: "6px", padding: "4px", backgroundColor: "#ffffff", display: "flex", justifyContent: "center", alignItems: "center" }}>
                {transferQr ? (
                  // eslint-disable-next-line @next/next/no-img-element -- ảnh QR là data URL tạo trên máy chủ
                  <img
                    src={transferQr.dataUrl}
                    alt={`Mã QR chuyển khoản cho đơn ${order.orderNumber}`}
                    width={145}
                    height={145}
                    style={{ display: "block", borderRadius: "4px" }}
                  />
                ) : (
                  <Image
                    src="/images/bank-transfer-qr.png"
                    alt="Mã QR chuyển khoản của cửa hàng"
                    width={145}
                    height={145}
                    style={{ display: "block", borderRadius: "4px" }}
                  />
                )}
              </div>
              {transferQr ? (
                <div style={{ fontSize: "11px", lineHeight: 1.6, maxWidth: "150px", textAlign: "left" }}>
                  <p style={{ margin: 0 }}><strong>Ngân hàng:</strong> {transferQr.bankName}</p>
                  <p style={{ margin: 0 }}><strong>Số TK:</strong> {transferQr.accountNo}</p>
                  {transferQr.accountName ? <p style={{ margin: 0 }}><strong>Chủ TK:</strong> {transferQr.accountName}</p> : null}
                  <p style={{ margin: 0 }}><strong>Số tiền:</strong> {formatCurrency(transferQr.amount)}</p>
                  <p style={{ margin: 0 }}><strong>Nội dung:</strong> {transferQr.content}</p>
                </div>
              ) : null}
            </div>
          ) : null}

          {/* Totals Section */}
          <div style={{ width: "260px", fontSize: "12px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", padding: "3px 0" }}>
              <span>Tổng tiền hàng:</span>
              <span>{formatCurrency(order.subTotal)}</span>
            </div>
            {order.discountTotal > 0n && (
              <div style={{ display: "flex", justifyContent: "space-between", padding: "3px 0", color: "#be185d" }}>
                <span>Mã giảm giá {order.couponCode ? `(${order.couponCode})` : ""}:</span>
                <span>-{formatCurrency(order.discountTotal)}</span>
              </div>
            )}
            <div style={{ display: "flex", justifyContent: "space-between", padding: "3px 0" }}>
              <span>Phí vận chuyển:</span>
              <span>{order.shippingTotal === 0n || order.shippingTotal === 0 ? "Miễn phí" : formatCurrency(order.shippingTotal)}</span>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", padding: "5px 0", borderTop: "2px double #be185d", marginTop: "5px", fontSize: "14px", color: "#be185d" }}>
              <strong>TỔNG THANH TOÁN:</strong>
              <strong>{formatCurrency(order.grandTotal)}</strong>
            </div>
          </div>
        </div>

        {/* Written Total In Words */}
        <div style={{ fontStyle: "italic", fontSize: "12px", borderBottom: "1px dashed #be185d", paddingBottom: "8px", marginBottom: "15px" }}>
          <strong>Bằng chữ:</strong> {totalWords}./.
        </div>

        {/* Signatures */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", textAlign: "center", marginTop: "20px", marginBottom: "90px", fontSize: "12px" }}>
          <div>
            <strong style={{ textTransform: "uppercase" }}>Người mua hàng</strong>
            <p style={{ margin: "2px 0 0 0", fontSize: "10px", color: "#6b7280" }}>(Ký, ghi rõ họ tên)</p>
          </div>
          <div>
            <strong style={{ textTransform: "uppercase" }}>Người bán hàng</strong>
            <p style={{ margin: "2px 0 0 0", fontSize: "10px", color: "#6b7280" }}>(Ký, ghi rõ họ tên)</p>
          </div>
        </div>

        {/* Thanks note */}
        <div style={{ textAlign: "center", fontSize: "12px", fontStyle: "italic", color: "#be185d", marginTop: "15px" }}>
          Cảm ơn Quý khách đã tin tưởng và lựa chọn Lumi Beauty!
        </div>
      </div>
    </div>
  );
}
