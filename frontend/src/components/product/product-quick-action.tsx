"use client";

import { useActionState, useEffect, useState, useRef } from "react";
import { Heart, ShoppingBag } from "lucide-react";
import Image from "next/image";
import { imageUrl, formatCurrency } from "@/lib/utils";
import {
  addToCartAction,
  toggleWishlistAction,
  type CommerceActionResult,
} from "@/app/actions/commerce";
import { useToast } from "@/components/ui/toast-provider";

type VariantItem = {
  id: bigint;
  title: string | null;
  sku: string | null;
  price: bigint;
  compareAtPrice: bigint | null;
  stockQuantity: number | null;
  stockStatus: string;
  isDefault: boolean;
  optionValues?: any;
};

type ProductAddToCartProps = {
  productId: bigint;
  variantId?: bigint | null;
  variants?: VariantItem[];
  productName?: string;
  productImages?: Array<{ path: string }>;
  returnTo?: string;
  variant?: "icon" | "full";
};

export function ProductAddToCart({
  productId,
  variantId,
  variants = [],
  productName = "Sản phẩm",
  productImages = [],
  returnTo = "/cart",
  variant = "icon",
}: ProductAddToCartProps) {
  const { success } = useToast();
  const [isOpen, setIsOpen] = useState(false);
  
  // Find default variant or first variant
  const defaultVar = variants.find(v => v.id === variantId) ?? variants.find(v => v.isDefault) ?? variants[0];
  const [selectedVariant, setSelectedVariant] = useState<VariantItem | undefined>(defaultVar);
  const [quantity, setQuantity] = useState(1);

  // Sync selected variant with prop changes if modal isn't open
  useEffect(() => {
    if (!isOpen && defaultVar) {
      setSelectedVariant(defaultVar);
    }
  }, [defaultVar, isOpen]);

  const [state, action, isPending] = useActionState(
    (_s: CommerceActionResult | null, formData: FormData) =>
      addToCartAction(formData),
    null,
  );

  useEffect(() => {
    if (!state) return;
    if (state.ok) {
      success("Đã thêm vào giỏ hàng!");
      setIsOpen(false);
    }
  }, [state, success]);

  // Helper to extract variant name or display first option value
  function getVariantLabel(v: VariantItem) {
    if (v.title) return v.title;
    const ov = v.optionValues;
    if (ov && typeof ov === "object") {
      const values = Object.values(ov);
      if (values.length > 0) return String(values[0]);
    }
    return `Biến thể #${v.id}`;
  }

  // Calculate discount percentage if compareAtPrice is higher than price
  const activePrice = selectedVariant?.price ?? 0n;
  const comparePrice = selectedVariant?.compareAtPrice ?? null;
  const pct = comparePrice && comparePrice > activePrice
    ? Math.round(100 - (Number(activePrice) / Number(comparePrice)) * 100)
    : 0;

  // Selected variant thumbnail
  const variantIndex = selectedVariant ? variants.indexOf(selectedVariant) : 0;
  const activeImgIndex = variantIndex >= 0 ? variantIndex : 0;
  const variantImg = productImages[activeImgIndex % Math.max(1, productImages.length)]?.path
    ? imageUrl(productImages[activeImgIndex % Math.max(1, productImages.length)]!.path)
    : (productImages[0]?.path ? imageUrl(productImages[0].path) : "");

  // If there are multiple variants, show popup modal on trigger button click
  const isMultiVariant = variants.length > 1;

  function handleTriggerClick(e: React.MouseEvent) {
    if (isMultiVariant) {
      e.preventDefault();
      e.stopPropagation();
      setIsOpen(true);
    }
  }

  if (variant === "full") {
    return (
      <>
        <form action={action} style={{ width: "100%" }} onSubmit={(e) => {
          if (isMultiVariant && !isOpen) {
            e.preventDefault();
            setIsOpen(true);
          }
        }}>
          <input type="hidden" name="productId" value={productId.toString()} />
          <input type="hidden" name="productVariantId" value={selectedVariant?.id.toString() ?? variantId?.toString() ?? ""} />
          <input type="hidden" name="quantity" value={quantity.toString()} />
          <input type="hidden" name="returnTo" value={returnTo} />
          <button
            type="submit"
            onClick={handleTriggerClick}
            disabled={isPending}
            style={{
              width: "100%", padding: "12px", borderRadius: 12,
              background: "var(--brand)", color: "#fff", fontWeight: 700,
              fontSize: "0.85rem", border: "none", cursor: isPending ? "not-allowed" : "pointer",
              display: "flex", alignItems: "center", justifyContent: "center", gap: 6,
              opacity: isPending ? 0.7 : 1, transition: "opacity 0.15s",
            }}
          >
            {isPending ? (
              <svg className="loading-spinner animate-spin" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden>
                <path d="M21 12a9 9 0 1 1-6.219-8.56" />
              </svg>
            ) : (
              <ShoppingBag size={14} aria-hidden />
            )}
            {isPending ? "Đang thêm…" : "Thêm vào giỏ"}
          </button>
        </form>

        {/* Modal Variant Selector */}
        {isOpen && (
          <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center p-0 sm:p-4 select-none">
            {/* Backdrop overlay */}
            <div
              className="absolute inset-0 bg-black/60 backdrop-blur-xs transition-opacity duration-300"
              onClick={() => setIsOpen(false)}
            />

            {/* Modal Box */}
            <div className="relative bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl shadow-2xl flex flex-col max-h-[85vh] sm:max-h-[80vh] overflow-hidden z-10 animate-slide-up">
              {/* Close icon */}
              <button
                type="button"
                className="absolute top-4 right-4 z-20 w-8 h-8 rounded-full bg-zinc-100 hover:bg-zinc-200 flex items-center justify-center text-zinc-500 hover:text-zinc-800 transition-colors"
                onClick={() => setIsOpen(false)}
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>

              <form action={action} className="flex flex-col h-full overflow-hidden">
                <input type="hidden" name="productId" value={productId.toString()} />
                <input type="hidden" name="productVariantId" value={selectedVariant?.id.toString() ?? ""} />
                <input type="hidden" name="quantity" value={quantity.toString()} />
                <input type="hidden" name="returnTo" value={returnTo} />

                {/* Info Header */}
                <div className="p-4 border-b border-zinc-100 flex gap-4 pr-12 bg-white">
                  <div className="w-24 h-24 rounded-xl overflow-hidden bg-zinc-50 border border-zinc-100 flex-shrink-0 relative">
                    {variantImg ? (
                      <Image
                        src={variantImg}
                        alt={productName}
                        fill
                        className="object-cover"
                        sizes="96px"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-[10px] text-zinc-400">
                        Lumi Beauty
                      </div>
                    )}
                  </div>
                  <div className="flex flex-col justify-end py-1">
                    <div className="flex items-baseline gap-2 flex-wrap">
                      {pct > 0 && (
                        <span className="bg-rose-100 text-rose-600 text-[10px] font-extrabold px-1.5 py-0.5 rounded">
                          -{pct}%
                        </span>
                      )}
                      <span className="text-lg font-black text-rose-600">
                        {selectedVariant ? formatCurrency(selectedVariant.price) : "0đ"}
                      </span>
                      {comparePrice && (
                        <span className="text-xs text-zinc-400 line-through">
                          {formatCurrency(comparePrice)}
                        </span>
                      )}
                    </div>

                    <div className="flex gap-1 mt-1.5 flex-wrap">
                      <span className="text-[9px] font-bold bg-emerald-50 text-emerald-600 px-1.5 py-0.5 rounded border border-emerald-100">
                        🚚 Freeship
                      </span>
                      <span className="text-[9px] font-bold bg-rose-50 text-rose-600 px-1.5 py-0.5 rounded border border-rose-100">
                        ⚡ Mua 200K giảm 10%
                      </span>
                    </div>

                    <div className="text-[11px] text-zinc-500 font-medium mt-2">
                      Đã chọn: <span className="text-zinc-800 font-bold">{selectedVariant ? getVariantLabel(selectedVariant) : ""}</span>
                    </div>
                  </div>
                </div>

                {/* Flash Sale Ribbon */}
                <div className="bg-gradient-to-r from-rose-500 to-orange-500 text-white px-4 py-2 text-[11px] font-bold flex justify-between items-center select-none">
                  <span className="flex items-center gap-1">
                    🔥 Flash Sale Đang Diễn Ra
                  </span>
                  <span className="opacity-90">
                    Kết thúc sau: <strong className="font-mono">00:09:28</strong>
                  </span>
                </div>

                {/* Scrollable variant options list */}
                <div className="p-4 overflow-y-auto flex-1 bg-white" style={{ maxHeight: "38vh" }}>
                  <div className="text-[11px] font-extrabold text-zinc-800 uppercase tracking-wider mb-2.5">
                    Màu sắc ({variants.length})
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    {variants.map((v, idx) => {
                      const isSelected = selectedVariant?.id === v.id;
                      const vImg = productImages[idx % Math.max(1, productImages.length)]?.path 
                        ? imageUrl(productImages[idx % Math.max(1, productImages.length)]!.path)
                        : variantImg;
                      const vLabel = getVariantLabel(v);
                      
                      return (
                        <button
                          key={v.id.toString()}
                          type="button"
                          onClick={() => setSelectedVariant(v)}
                          className={`flex flex-col border rounded-xl overflow-hidden text-left transition-all relative ${
                            isSelected
                              ? "border-rose-500 bg-rose-50/10 ring-1 ring-rose-500 shadow-sm"
                              : "border-zinc-200 hover:border-zinc-300 bg-white"
                          }`}
                        >
                          <div className="aspect-square w-full relative bg-zinc-50 border-b border-zinc-100">
                            {vImg ? (
                              <Image
                                src={vImg}
                                alt={vLabel}
                                fill
                                className="object-cover"
                                sizes="100px"
                              />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center text-[8px] text-zinc-400">
                                {vLabel}
                              </div>
                            )}
                          </div>
                          <div className="p-1.5 text-[10px] font-bold text-zinc-700 truncate text-center w-full">
                            {vLabel}
                          </div>

                          {isSelected && (
                            <div className="absolute top-1 right-1 bg-rose-500 text-white rounded-full p-0.5 z-10 shadow">
                              <svg className="w-2.5 h-2.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="4">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                              </svg>
                            </div>
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {/* Quantity adjustment section */}
                  <div className="flex items-center justify-between border-t border-zinc-100 mt-5 pt-3.5">
                    <span className="text-[11px] font-bold text-zinc-700 uppercase tracking-wider">Số lượng</span>
                    <div className="flex items-center border border-zinc-300 rounded-lg overflow-hidden bg-white shadow-xs">
                      <button
                        type="button"
                        onClick={() => setQuantity(q => Math.max(1, q - 1))}
                        className="w-8 h-7 flex items-center justify-center bg-zinc-50 hover:bg-zinc-100 text-zinc-600 font-bold border-r border-zinc-200 transition-colors text-xs"
                      >
                        -
                      </button>
                      <div className="w-10 text-center text-xs font-bold text-zinc-800">
                        {quantity}
                      </div>
                      <button
                        type="button"
                        onClick={() => setQuantity(q => q + 1)}
                        className="w-8 h-7 flex items-center justify-center bg-zinc-50 hover:bg-zinc-100 text-zinc-600 font-bold border-l border-zinc-200 transition-colors text-xs"
                      >
                        +
                      </button>
                    </div>
                  </div>
                </div>

                {/* Confirm Button */}
                <div className="p-4 border-t border-zinc-100 bg-zinc-50 flex gap-3">
                  <button
                    type="submit"
                    disabled={isPending}
                    className="w-full bg-rose-600 hover:bg-rose-700 text-white font-extrabold py-3 px-4 rounded-xl text-xs flex items-center justify-center gap-2 transition-all shadow active:scale-[0.98] disabled:opacity-50"
                  >
                    {isPending ? (
                      <svg className="loading-spinner animate-spin" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                        <path d="M21 12a9 9 0 1 1-6.219-8.56" />
                      </svg>
                    ) : (
                      <ShoppingBag size={14} />
                    )}
                    {isPending ? "Đang thêm vào giỏ hàng…" : "Thêm vào giỏ hàng"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </>
    );
  }

  return (
    <>
      <form action={action} onSubmit={(e) => {
        if (isMultiVariant && !isOpen) {
          e.preventDefault();
          e.stopPropagation();
          setIsOpen(true);
        }
      }}>
        <input type="hidden" name="productId" value={productId.toString()} />
        <input
          type="hidden"
          name="productVariantId"
          value={selectedVariant?.id.toString() ?? variantId?.toString() ?? ""}
        />
        <input type="hidden" name="quantity" value={quantity.toString()} />
        <input type="hidden" name="returnTo" value={returnTo} />
        <button
          className="product-card__action-btn product-card__action-btn--cart"
          type="submit"
          onClick={handleTriggerClick}
          disabled={isPending}
          aria-label="Mua nhanh"
          title="Mua nhanh"
        >
          {isPending ? (
            <svg className="loading-spinner animate-spin" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden>
              <path d="M21 12a9 9 0 1 1-6.219-8.56" />
            </svg>
          ) : (
            <ShoppingBag size={14} aria-hidden />
          )}
        </button>
      </form>

      {/* Modal Variant Selector */}
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center p-0 sm:p-4 select-none">
          {/* Backdrop overlay */}
          <div
            className="absolute inset-0 bg-black/60 backdrop-blur-xs transition-opacity duration-300"
            onClick={() => setIsOpen(false)}
          />

          {/* Modal Box */}
          <div className="relative bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl shadow-2xl flex flex-col max-h-[85vh] sm:max-h-[80vh] overflow-hidden z-10 animate-slide-up">
            {/* Close icon */}
            <button
              type="button"
              className="absolute top-4 right-4 z-20 w-8 h-8 rounded-full bg-zinc-100 hover:bg-zinc-200 flex items-center justify-center text-zinc-500 hover:text-zinc-800 transition-colors"
              onClick={() => setIsOpen(false)}
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>

            <form action={action} className="flex flex-col h-full overflow-hidden">
              <input type="hidden" name="productId" value={productId.toString()} />
              <input type="hidden" name="productVariantId" value={selectedVariant?.id.toString() ?? ""} />
              <input type="hidden" name="quantity" value={quantity.toString()} />
              <input type="hidden" name="returnTo" value={returnTo} />

              {/* Info Header */}
              <div className="p-4 border-b border-zinc-100 flex gap-4 pr-12 bg-white">
                <div className="w-24 h-24 rounded-xl overflow-hidden bg-zinc-50 border border-zinc-100 flex-shrink-0 relative">
                  {variantImg ? (
                    <Image
                      src={variantImg}
                      alt={productName}
                      fill
                      className="object-cover"
                      sizes="96px"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-[10px] text-zinc-400">
                      Lumi Beauty
                    </div>
                  )}
                </div>
                <div className="flex flex-col justify-end py-1">
                  <div className="flex items-baseline gap-2 flex-wrap">
                    {pct > 0 && (
                      <span className="bg-rose-100 text-rose-600 text-[10px] font-extrabold px-1.5 py-0.5 rounded">
                        -{pct}%
                      </span>
                    )}
                    <span className="text-lg font-black text-rose-600">
                      {selectedVariant ? formatCurrency(selectedVariant.price) : "0đ"}
                    </span>
                    {comparePrice && (
                      <span className="text-xs text-zinc-400 line-through">
                        {formatCurrency(comparePrice)}
                      </span>
                    )}
                  </div>

                  <div className="flex gap-1 mt-1.5 flex-wrap">
                    <span className="text-[9px] font-bold bg-emerald-50 text-emerald-600 px-1.5 py-0.5 rounded border border-emerald-100">
                      🚚 Freeship
                    </span>
                    <span className="text-[9px] font-bold bg-rose-50 text-rose-600 px-1.5 py-0.5 rounded border border-rose-100">
                      ⚡ Mua 200K giảm 10%
                    </span>
                  </div>

                  <div className="text-[11px] text-zinc-500 font-medium mt-2">
                    Đã chọn: <span className="text-zinc-800 font-bold">{selectedVariant ? getVariantLabel(selectedVariant) : ""}</span>
                  </div>
                </div>
              </div>

              {/* Flash Sale Ribbon */}
              <div className="bg-gradient-to-r from-rose-500 to-orange-500 text-white px-4 py-2 text-[11px] font-bold flex justify-between items-center select-none">
                <span className="flex items-center gap-1">
                  🔥 Flash Sale Đang Diễn Ra
                </span>
                <span className="opacity-90">
                  Kết thúc sau: <strong className="font-mono">00:09:28</strong>
                </span>
              </div>

              {/* Scrollable variant options list */}
              <div className="p-4 overflow-y-auto flex-1 bg-white" style={{ maxHeight: "38vh" }}>
                <div className="text-[11px] font-extrabold text-zinc-800 uppercase tracking-wider mb-2.5">
                  Màu sắc ({variants.length})
                </div>

                <div className="grid grid-cols-3 gap-2">
                  {variants.map((v, idx) => {
                    const isSelected = selectedVariant?.id === v.id;
                    const vImg = productImages[idx % Math.max(1, productImages.length)]?.path 
                      ? imageUrl(productImages[idx % Math.max(1, productImages.length)]!.path)
                      : variantImg;
                    const vLabel = getVariantLabel(v);
                    
                    return (
                      <button
                        key={v.id.toString()}
                        type="button"
                        onClick={() => setSelectedVariant(v)}
                        className={`flex flex-col border rounded-xl overflow-hidden text-left transition-all relative ${
                          isSelected
                            ? "border-rose-500 bg-rose-50/10 ring-1 ring-rose-500 shadow-sm"
                            : "border-zinc-200 hover:border-zinc-300 bg-white"
                        }`}
                      >
                        <div className="aspect-square w-full relative bg-zinc-50 border-b border-zinc-100">
                          {vImg ? (
                            <Image
                              src={vImg}
                              alt={vLabel}
                              fill
                              className="object-cover"
                              sizes="100px"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-[8px] text-zinc-400">
                              {vLabel}
                            </div>
                          )}
                        </div>
                        <div className="p-1.5 text-[10px] font-bold text-zinc-700 truncate text-center w-full">
                          {vLabel}
                        </div>

                        {isSelected && (
                          <div className="absolute top-1 right-1 bg-rose-500 text-white rounded-full p-0.5 z-10 shadow">
                            <svg className="w-2.5 h-2.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="4">
                              <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                            </svg>
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Quantity adjustment section */}
                <div className="flex items-center justify-between border-t border-zinc-100 mt-5 pt-3.5">
                  <span className="text-[11px] font-bold text-zinc-700 uppercase tracking-wider">Số lượng</span>
                  <div className="flex items-center border border-zinc-300 rounded-lg overflow-hidden bg-white shadow-xs">
                    <button
                      type="button"
                      onClick={() => setQuantity(q => Math.max(1, q - 1))}
                      className="w-8 h-7 flex items-center justify-center bg-zinc-50 hover:bg-zinc-100 text-zinc-600 font-bold border-r border-zinc-200 transition-colors text-xs"
                    >
                      -
                    </button>
                    <div className="w-10 text-center text-xs font-bold text-zinc-800">
                      {quantity}
                    </div>
                    <button
                      type="button"
                      onClick={() => setQuantity(q => q + 1)}
                      className="w-8 h-7 flex items-center justify-center bg-zinc-50 hover:bg-zinc-100 text-zinc-600 font-bold border-l border-zinc-200 transition-colors text-xs"
                    >
                      +
                    </button>
                  </div>
                </div>
              </div>

              {/* Confirm Button */}
              <div className="p-4 border-t border-zinc-100 bg-zinc-50 flex gap-3">
                <button
                  type="submit"
                  disabled={isPending}
                  className="w-full bg-rose-600 hover:bg-rose-700 text-white font-extrabold py-3 px-4 rounded-xl text-xs flex items-center justify-center gap-2 transition-all shadow active:scale-[0.98] disabled:opacity-50"
                >
                  {isPending ? (
                    <svg className="loading-spinner animate-spin" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                      <path d="M21 12a9 9 0 1 1-6.219-8.56" />
                    </svg>
                  ) : (
                    <ShoppingBag size={14} />
                  )}
                  {isPending ? "Đang thêm vào giỏ hàng…" : "Thêm vào giỏ hàng"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}

/* ── Wishlist ───────────────────────────────────────────────────── */

type WishlistCookieKey = `wl_${string}`;

/** Read a cookie to know if this product+variant was added to wishlist. */
function readWlCookie(key: WishlistCookieKey): boolean {
  if (typeof document === "undefined") return false;
  return document.cookie.includes(`${key}=1`);
}

/** Write a wishlist cookie (30-day expiry). */
function writeWlCookie(key: WishlistCookieKey, present: boolean) {
  if (typeof document === "undefined") return;
  const maxAge = 60 * 60 * 24 * 30;
  document.cookie = `${key}=${present ? "1" : ""}; path=/; max-age=${present ? maxAge : 0}; SameSite=Lax`;
}

/** Action result shape from toggleWishlistAction. */
type ToggleResult = { ok: boolean; added: boolean; message: string } | null;

/**
 * Wishlist toggle button.
 *
 * - Lần 1 nhấn  → thêm vào wishlist (trái tim đỏ) + toast "Đã thêm…"
 * - Lần 2 nhấn  → xóa khỏi wishlist (trái tim outline) + toast "Đã xóa…"
 * - Luôn clickable — không disabled.
 */
export function ProductAddToWishlist({
  productId,
  variantId,
  returnTo,
  isInWishlist: initialInWishlist,
  className,
}: ProductAddToCartProps & { isInWishlist?: boolean; className?: string }) {
  const { success, error } = useToast();

  const cookieKey: WishlistCookieKey = `wl_${productId}_${variantId ?? "novariant"}`;

  // Server renders with initialInWishlist ?? false (never reads document.cookie on server).
  // After hydration, a one-time effect updates from cookie when no server state was provided.
  const [inWishlist, setInWishlist] = useState<boolean>(
    initialInWishlist ?? false,
  );

  useEffect(() => {
    if (initialInWishlist === undefined) {
      setInWishlist(readWlCookie(cookieKey));
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Track pending state so the user can see the toggle is happening
  const [pending, setPending] = useState(false);

  const [state, action] = useActionState<
    ToggleResult,
    FormData
  >(
    (_s, formData: FormData) => toggleWishlistAction(formData),
    null,
  );

  // Keep a ref of the state before the latest effect ran,
  // so we can revert to the correct value on error.
  const prevState = useRef<boolean | null>(null);

  useEffect(() => {
    if (!state) return;

    if (state.ok) {
      const nowInWishlist = state.added;
      setInWishlist(nowInWishlist);
      setPending(false);
      writeWlCookie(cookieKey, nowInWishlist);

      if (state.added) {
        success(state.message);
      } else {
        success(state.message);
      }
    } else {
      // Revert to what the server actually had before this toggle
      const revertTo = prevState.current ?? false;
      setInWishlist(revertTo);
      setPending(false);
      writeWlCookie(cookieKey, revertTo);
      error(state.message);
    }

    prevState.current = null;
  }, [state, cookieKey, success, error]);

  function handleClick() {
    if (pending) return;
    // Save current state so we can revert on failure
    prevState.current = inWishlist;
    // Optimistic toggle
    const next = !inWishlist;
    setInWishlist(next);
    setPending(true);
  }

  return (
    <form
      action={action}
      onSubmit={handleClick}
      className={className}
    >
      <input type="hidden" name="productId" value={productId.toString()} />
      <input
        type="hidden"
        name="productVariantId"
        value={variantId ? variantId.toString() : ""}
      />
      <input type="hidden" name="returnTo" value={returnTo ?? ""} />
      <button
        aria-label={inWishlist ? "Xóa khỏi wishlist" : "Lưu wishlist"}
        className={`wishlist-btn${inWishlist ? " is-in-wishlist" : ""}`}
        type="submit"
        disabled={pending}
        aria-pressed={inWishlist}
        suppressHydrationWarning
      >
        <Heart
          size={18}
          strokeWidth={inWishlist ? 0 : 2}
          fill={inWishlist ? "#ef4444" : "none"}
          color={inWishlist ? "#ef4444" : "currentColor"}
          aria-hidden
        />
      </button>
    </form>
  );
}
