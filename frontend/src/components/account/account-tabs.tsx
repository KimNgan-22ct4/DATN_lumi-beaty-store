"use client";

import Link from "next/link";
import { Package, MapPin, User2, Sparkles } from "lucide-react";
import { AccountOrders } from "@/components/account/account-orders";
import { AccountAddresses } from "@/components/account/account-addresses";
import { AccountProfile } from "@/components/account/account-profile";
import { AccountSkinHistory, type SkinHistoryItem } from "@/components/account/account-skin-history";

type User = {
  id: bigint;
  name: string;
  email: string;
  phone: string | null;
  role: string;
};

type Order = {
  id: bigint;
  orderNumber: string;
  status: string;
  paymentStatus: string;
  fulfillmentStatus: string;
  grandTotal: bigint;
  placedAt: Date | null;
  itemCount: number;
};

type Address = {
  id: bigint;
  firstName: string;
  lastName: string | null;
  label: string | null;
  addressLine1: string;
  addressLine2: string | null;
  city: string | null;
  state: string | null;
  phone: string | null;
  isDefault: boolean;
};

export function AccountTabs({
  user,
  orders,
  addresses,
  skinHistory,
  activeTab,
  reviewPending = {},
}: {
  user: User;
  orders: Order[];
  addresses: Address[];
  skinHistory: SkinHistoryItem[];
  activeTab: string;
  reviewPending?: Record<string, number>;
}) {
  const pendingTotal = Object.values(reviewPending).reduce((a, b) => a + b, 0);
  const tabs = [
    { id: "orders", label: "Đơn hàng", icon: Package },
    { id: "skin", label: "Phân tích da", icon: Sparkles },
    { id: "addresses", label: "Địa chỉ", icon: MapPin },
    { id: "profile", label: "Hồ sơ", icon: User2 },
  ];

  const current = tabs.find((t) => t.id === activeTab)?.id ?? "orders";

  return (
    <div className="account-tabs">
      <nav className="account-tabs__nav" aria-label="Tài khoản">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          return (
            <Link
              key={tab.id}
              href={`/account?tab=${tab.id}`}
              className={`account-tab ${current === tab.id ? "is-active" : ""}`}
              aria-current={current === tab.id ? "page" : undefined}
            >
              <Icon size={16} aria-hidden />
              {tab.label}
              {tab.id === "orders" && pendingTotal > 0 ? (
                <span className="account-tab__badge" title="Sản phẩm chờ đánh giá">{pendingTotal}</span>
              ) : null}
            </Link>
          );
        })}
      </nav>

      <div className="account-tabs__content">
        {current === "orders" && (
          <AccountOrders orders={orders} reviewPending={reviewPending} />
        )}
        {current === "skin" && (
          <AccountSkinHistory items={skinHistory} />
        )}
        {current === "addresses" && (
          <AccountAddresses addresses={addresses} />
        )}
        {current === "profile" && (
          <AccountProfile user={user} />
        )}
      </div>
    </div>
  );
}
