"use client";

import { useActionState, useState, useEffect, useMemo } from "react";
import { ShoppingBag, Heart } from "lucide-react";
import {
  addToCartAction,
  toggleWishlistAction,
  type CommerceActionResult,
} from "@/app/actions/commerce";
import { useToast } from "@/components/ui/toast-provider";

type ProductDetailActionsProps = {
  productId: bigint;
  productName: string;
  variants: Array<{
    id: bigint;
    title: string | null;
    optionValues: unknown;
    price: bigint;
    stockQuantity: number | null;
    stockStatus: string;
  }>;
  metaColors: string[];
  metaSizes: string[];
  outOfStock: boolean;
};

// Detect option group from a key name
function detectGroup(key: string): "color" | "size" | "other" {
  const k = key.toLowerCase();
  if (k.includes("màu") || k.includes("color") || k.includes("colour") || k.includes("mau"))
    return "color";
  if (
    k.includes("size") ||
    k.includes("kích") ||
    k.includes("cỡ") ||
    k === "sz" ||
    k === "dung tich" ||
    k.includes("dung_tich") ||
    k.includes("tích") ||
    k.includes("tich")
  )
    return "size";
  return "other";
}

type OptionGroup = {
  label: string;
  options: Array<{ value: string; label: string; swatchColor?: string }>;
};

// Build option groups from meta colors/sizes and variant data
function buildOptionGroups(
  metaColors: string[],
  metaSizes: string[],
  variants: ProductDetailActionsProps["variants"],
): { groups: OptionGroup[]; colorIndex: Map<string, bigint[]>; sizeIndex: Map<string, bigint[]> } {
  const colorMap = new Map<string, Set<bigint>>();
  const sizeMap = new Map<string, Set<bigint>>();

  const COLOR_HEX: Record<string, string> = {
    Đen: "#171717", Trắng: "#f5f5f5", Xám: "#9ca3af",
    Đỏ: "#dc2626", "Xanh navy": "#1e3a5f", "Xanh dương": "#2563eb",
    "Xanh lá": "#16a34a", Vàng: "#ca8a04", Cam: "#ea580c",
    Hồng: "#db2777", Tím: "#7c3aed", Beige: "#d4b896", Nâu: "#78350f",
  };

  // Build color index from variants
  for (const v of variants) {
    if (!v.optionValues || typeof v.optionValues !== "object") continue;
    const ov = v.optionValues as Record<string, unknown>;
    let colorVal = "";
    let sizeVal = "";
    const otherEntries: Array<{ k: string; val: unknown }> = [];

    for (const [k, val] of Object.entries(ov)) {
      if (!val) continue;
      const group = detectGroup(k);
      const strVal = String(val).trim();
      if (group === "color" && !colorVal) colorVal = strVal;
      else if (group === "size" && !sizeVal) sizeVal = strVal;
      else otherEntries.push({ k, val });
    }

    if (colorVal && !sizeVal && otherEntries.length > 0) {
      sizeVal = String(otherEntries[0].val).trim();
    }

    if (!colorVal && !sizeVal) continue;
    if (colorVal) {
      if (!colorMap.has(colorVal)) colorMap.set(colorVal, new Set());
      colorMap.get(colorVal)!.add(v.id);
    }
    if (sizeVal) {
      if (!sizeMap.has(sizeVal)) sizeMap.set(sizeVal, new Set());
      sizeMap.get(sizeVal)!.add(v.id);
    }
  }

  const groups: OptionGroup[] = [];

  if (metaColors.length > 0 || colorMap.size > 0) {
    const colors = metaColors.length > 0 ? metaColors : [...colorMap.keys()];
    groups.push({
      label: "Màu sắc",
      options: colors
        .map((value) => ({
          value,
          label: value,
          swatchColor: COLOR_HEX[value] ?? (value.match(/^#[0-9a-f]{3,6}$/i) ? value : undefined),
        }))
        .filter((opt) => !metaColors.length || colorMap.has(opt.value) || colorMap.size === 0)
        .sort((a, b) => a.value.localeCompare(b.value)),
    });
  }

  if (metaSizes.length > 0 || sizeMap.size > 0) {
    const sizes = metaSizes.length > 0 ? metaSizes : [...sizeMap.keys()];
    groups.push({
      label: "Kích cỡ",
      options: sizes
        .map((value) => ({
          value: Number.isInteger(Number(value)) ? String(Number(value)) : value,
          label: Number.isInteger(Number(value)) ? String(Number(value)) : value,
        }))
        .filter((opt) => !metaSizes.length || sizeMap.has(opt.value) || sizeMap.size === 0)
        .sort((a, b) => {
          const na = Number(a.value);
          const nb = Number(b.value);
          if (!isNaN(na) && !isNaN(nb) && Number.isInteger(na) && Number.isInteger(nb)) {
            return na - nb;
          }
          return a.value.localeCompare(b.value);
        }),
    });
  }

  return {
    groups,
    colorIndex: new Map([...colorMap.entries()].map(([k, v]) => [k, [...v]])),
    sizeIndex: new Map([...sizeMap.entries()].map(([k, v]) => [k, [...v]])),
  };
}

// Find best matching variantId based on selected color + size
function findVariantId(
  variants: ProductDetailActionsProps["variants"],
  selectedColor: string,
  selectedSize: string,
): bigint | null {
  for (const v of variants) {
    if (!v.optionValues || typeof v.optionValues !== "object") continue;
    const ov = v.optionValues as Record<string, unknown>;
    let colorVal = "";
    let sizeVal = "";
    const otherEntries: Array<{ k: string; val: unknown }> = [];

    for (const [k, val] of Object.entries(ov)) {
      if (!val) continue;
      const group = detectGroup(k);
      const strVal = String(val).trim();
      if (group === "color" && !colorVal) colorVal = strVal;
      else if (group === "size" && !sizeVal) sizeVal = strVal;
      else otherEntries.push({ k, val });
    }

    if (colorVal && !sizeVal && otherEntries.length > 0) {
      sizeVal = String(otherEntries[0].val).trim();
    }

    const colorMatch = !selectedColor || colorVal === selectedColor;
    const sizeMatch = !selectedSize || sizeVal === selectedSize;

    if (colorMatch && sizeMatch) return v.id;
  }
  return null;
}

function QuantityStepper({ name }: { name: string }) {
  const [qty, setQty] = useState(1);

  return (
    <div className="qty-stepper">
      <button
        type="button"
        className="qty-stepper__btn"
        aria-label="Giảm số lượng"
        onClick={() => setQty((q) => Math.max(1, q - 1))}
      >
        −
      </button>
      <input
        className="qty-stepper__input"
        id="quantity"
        min={1}
        name={name}
        type="number"
        value={qty}
        onChange={(e) => {
          const v = parseInt(e.target.value, 10);
          setQty(isNaN(v) || v < 1 ? 1 : v);
        }}
        readOnly
      />
      <button
        type="button"
        className="qty-stepper__btn"
        aria-label="Tăng số lượng"
        onClick={() => setQty((q) => q + 1)}
      >
        +
      </button>
    </div>
  );
}

export function ProductDetailActions({
  productId,
  productName: _productName,
  variants,
  metaColors,
  metaSizes,
  outOfStock,
}: ProductDetailActionsProps) {
  const { groups } = buildOptionGroups(metaColors, metaSizes, variants);
  const hasGroups = groups.length > 0;

  const [selectedColor, setSelectedColor] = useState(
    groups.find((g) => g.label === "Màu sắc")?.options[0]?.value ?? "",
  );
  const [selectedSize, setSelectedSize] = useState(
    groups.find((g) => g.label === "Kích cỡ")?.options[0]?.value ?? "",
  );

  const activeVariantId = useMemo(
    () => findVariantId(variants, selectedColor, selectedSize),
    [variants, selectedColor, selectedSize],
  );
  const [isWishlisted, setIsWishlisted] = useState(false);
  const [wishlistToggling, setWishlistToggling] = useState(false);

  const { success: toastSuccess, error: toastError } = useToast();

  async function handleWishlistToggle() {
    const vid = activeVariantId;
    setWishlistToggling(true);
    const fd = new FormData();
    fd.append("productId", productId.toString());
    if (vid) fd.append("productVariantId", vid.toString());
    const result = await toggleWishlistAction(fd);
    setWishlistToggling(false);
    if (result.ok) {
      setIsWishlisted(result.added);
      toastSuccess(result.added ? "Đã lưu vào wishlist!" : "Đã xóa khỏi wishlist!");
    } else {
      toastError(result.message || "Không thể cập nhật wishlist.");
    }
  }

  const [cartState, cartAction, cartPending] = useActionState(
    (_s: CommerceActionResult | null, formData: FormData) =>
      addToCartAction(formData),
    null,
  );

  useEffect(() => {
    if (cartState?.ok && cartState.redirectTo) {
      window.location.href = cartState.redirectTo;
    }
  }, [cartState]);

  const needsSelection = hasGroups && (!selectedColor || !selectedSize);

  return (
    <>
      {cartState && !cartState.ok ? (
        <div className="error-box mb-3" role="alert">
          {cartState.message}
        </div>
      ) : null}

      <form action={cartAction} className="product-info__form">
        <input type="hidden" name="productId" value={productId.toString()} />
        <input type="hidden" name="returnTo" value="/cart" />
        <input type="hidden" name="productVariantId" value={activeVariantId?.toString() ?? ""} />
        <input type="hidden" name="selectedColor" value={selectedColor} />
        <input type="hidden" name="selectedSize" value={selectedSize} />

        {hasGroups ? (
          <div className="product-option-pickers">
            {groups.map((group) => {
              const isColorGroup = group.label === "Màu sắc";
              const selectedVal = isColorGroup ? selectedColor : selectedSize;

              return (
                <fieldset
                  key={group.label}
                  className="product-option-group"
                  aria-label={group.label}
                >
                  <legend className="product-option-group__label">
                    {group.label}
                    {selectedVal && (
                      <span className="product-option-group__selected">
                        {" "}— {selectedVal}
                      </span>
                    )}
                  </legend>

                  <div
                    className={
                      isColorGroup
                        ? "product-option-group__swatches"
                        : "product-option-group__sizes"
                    }
                  >
                    {group.options.map((opt) => {
                      const isActive = selectedVal === opt.value;

                      if (isColorGroup) {
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            className={`product-swatch-btn${isActive ? " is-active" : ""}`}
                            style={
                              opt.swatchColor
                                ? { backgroundColor: opt.swatchColor }
                                : { backgroundColor: "#ccc" }
                            }
                            aria-label={opt.label}
                            aria-pressed={isActive}
                            title={opt.label}
                            onClick={() => setSelectedColor(opt.value)}
                          >
                            {opt.value === "Trắng" && (
                              <span className="swatch-label">{opt.label}</span>
                            )}
                          </button>
                        );
                      }

                      return (
                        <button
                          key={opt.value}
                          type="button"
                          className={`product-size-btn${isActive ? " is-active" : ""}`}
                          aria-pressed={isActive}
                          onClick={() => setSelectedSize(opt.value)}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </fieldset>
              );
            })}
          </div>
        ) : null}

        <div className="product-info__field">
          <label className="product-info__label">
            Số lượng
          </label>
          <QuantityStepper name="quantity" />
        </div>

        <div className="product-info__actions-row">
          <button
            type="submit"
            className="btn-primary"
            disabled={outOfStock || cartPending || needsSelection}
          >
            <ShoppingBag size={17} />
            {cartPending
              ? "Đang thêm…"
              : outOfStock
                ? "Hết hàng"
                : needsSelection
                  ? "Chọn màu / kích cỡ"
                  : hasGroups && !activeVariantId
                    ? "Thêm vào giỏ"
                    : "Thêm vào giỏ"}
          </button>

          <button
            type="button"
            className={`btn-icon-wishlist${isWishlisted ? " is-wishlisted" : ""}`}
            onClick={handleWishlistToggle}
            disabled={wishlistToggling}
            aria-label={isWishlisted ? "Xóa khỏi wishlist" : "Lưu vào wishlist"}
          >
            <Heart size={20} fill={isWishlisted ? "currentColor" : "none"} />
          </button>
        </div>
      </form>
    </>
  );
}
