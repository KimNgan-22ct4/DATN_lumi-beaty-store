"use client";

import { useState } from "react";
import { Heart, Search, ShoppingBag, User2 } from "lucide-react";
import Link from "next/link";
import { MiniCart } from "@/components/cart/mini-cart";

type CartItem = {
  id: bigint;
  productName: string;
  quantity: number;
  lineTotal: bigint;
  unitPrice: bigint;
  variantName: string | null;
  product: { slug: string; images: { path: string }[] };
};

type HeaderIconsProps = {
  cartCount: number;
  wishlistCount: number;
  userLoggedIn: boolean;
  cartItems?: CartItem[];
  cartSubTotal?: bigint;
};

export function HeaderIcons({
  cartCount,
  wishlistCount,
  userLoggedIn,
  cartItems = [],
  cartSubTotal = 0n,
}: HeaderIconsProps) {
  const [miniCartOpen, setMiniCartOpen] = useState(false);

  return (
    <>
      <Link href="/search" className="header-icon-btn" aria-label="Tìm kiếm">
        <Search size={18} />
      </Link>
      <Link
        href={userLoggedIn ? "/account" : "/login"}
        className="header-icon-btn hidden sm:flex"
        aria-label="Tài khoản"
      >
        <User2 size={18} />
      </Link>
      <Link
        href="/wishlist"
        className="header-icon-btn relative hidden sm:flex"
        aria-label="Wishlist"
      >
        <Heart size={18} />
        {wishlistCount > 0 && (
          <span className="header-badge">{wishlistCount}</span>
        )}
      </Link>
      <button
        type="button"
        className="cart-btn whitespace-nowrap shrink-0 flex items-center gap-2"
        onClick={() => setMiniCartOpen(true)}
        aria-label={`Giỏ hàng — ${cartCount} sản phẩm`}
      >
        <ShoppingBag size={16} className="shrink-0" />
        <span className="hidden sm:inline whitespace-nowrap font-bold">GIỎ HÀNG</span>
        {cartCount > 0 && (
          <span className="cart-count">{cartCount}</span>
        )}
      </button>

      {miniCartOpen && (
        <MiniCart
          items={cartItems}
          subTotal={cartSubTotal}
          onClose={() => setMiniCartOpen(false)}
        />
      )}
    </>
  );
}
