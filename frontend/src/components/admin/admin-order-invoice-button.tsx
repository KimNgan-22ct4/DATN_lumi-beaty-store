"use client";

import { useState } from "react";
import { OrderInvoice, type InvoiceOrder } from "@/components/order/order-invoice";

export function AdminOrderInvoiceButton({ order }: { order: InvoiceOrder }) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <button
        onClick={() => setIsOpen(true)}
        className="btn-secondary invoice-no-print"
        style={{
          background: "#fdf2f8",
          borderColor: "#f472b6",
          color: "#be185d",
          fontWeight: "bold",
          display: "inline-flex",
          alignItems: "center",
          gap: "6px",
          padding: "8px 16px",
          borderRadius: "6px",
          fontSize: "14px",
          cursor: "pointer",
          border: "1px solid"
        }}
      >
        📄 Xem hóa đơn bán hàng
      </button>

      {isOpen && (
        <div
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: "rgba(0, 0, 0, 0.5)",
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            zIndex: 1000,
            overflowY: "auto",
            padding: "20px",
          }}
          onClick={() => setIsOpen(false)}
        >
          <div
            style={{
              backgroundColor: "#ffffff",
              borderRadius: "8px",
              maxWidth: "640px",
              width: "100%",
              position: "relative",
              padding: "40px 20px 20px 20px",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={() => setIsOpen(false)}
              style={{
                position: "absolute",
                top: "10px",
                right: "15px",
                border: "none",
                background: "none",
                fontSize: "28px",
                cursor: "pointer",
                color: "#be185d",
                fontWeight: "bold",
                zIndex: 10,
              }}
            >
              &times;
            </button>
            <div style={{ maxHeight: "80vh", overflowY: "auto", paddingRight: "5px" }}>
              <OrderInvoice order={order} />
            </div>
          </div>
        </div>
      )}
    </>
  );
}
