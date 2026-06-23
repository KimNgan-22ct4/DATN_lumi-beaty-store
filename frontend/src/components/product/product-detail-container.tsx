"use client";

import { useState, useEffect, useMemo, useActionState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ShieldCheck, Truck, ShoppingBag, Heart } from "lucide-react";
import { addToCartAction, toggleWishlistAction, type CommerceActionResult } from "@/app/actions/commerce";
import { useToast } from "@/components/ui/toast-provider";
import { imageUrl, formatCurrency, discountPercent } from "@/lib/utils";

type ProductImage = {
  id: bigint;
  path: string;
  isPrimary: boolean;
};

type ProductVariant = {
  id: bigint;
  title: string | null;
  sku: string | null;
  optionValues: unknown;
  price: bigint;
  compareAtPrice: bigint | null;
  stockQuantity: number | null;
  stockStatus: string;
  isDefault: boolean;
  images?: ProductImage[];
};

type ProductDetail = {
  id: bigint;
  name: string;
  slug: string;
  excerpt: string | null;
  description: string | null;
  priceMin: bigint | null;
  priceMax: bigint | null;
  compareAtPriceMin: bigint | null;
  compareAtPriceMax: bigint | null;
  stockStatus: string;
  meta: unknown;
  primaryCategory: { name: string; slug: string } | null;
  images: ProductImage[];
  variants: ProductVariant[];
  tagRelations: Array<{ id: bigint; tag: { name: string; slug: string } }>;
};

type Props = {
  product: ProductDetail;
  userLoggedIn: boolean;
};

function detectGroup(key: string): "color" | "size" | "other" {
  const k = key.toLowerCase();
  if (k.includes("màu") || k.includes("color") || k.includes("colour") || k.includes("mau"))
    return "color";
  if (k.includes("size") || k.includes("kích") || k.includes("cỡ") || k === "sz" || k === "dung tich" || k.includes("dung_tich"))
    return "size";
  return "other";
}

function stripHtml(value: string) {
  return value.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
}

function buildProductIntro(product: ProductDetail, meta: Record<string, unknown>) {
  const category = product.primaryCategory?.name?.toLowerCase() ?? "làm đẹp";
  const benefits = typeof meta.benefits === "string" && meta.benefits.trim()
    ? meta.benefits.trim()
    : "hoàn thiện routine làm đẹp hằng ngày";
  const skinType = typeof meta.skinType === "string" && meta.skinType.trim()
    ? meta.skinType.trim()
    : "nhiều nhu cầu sử dụng";

  return `${product.name} là sản phẩm ${category} được Lumi Beauty chọn lọc để hỗ trợ ${benefits}. Kết cấu và trải nghiệm sử dụng phù hợp với ${skinType}, dễ kết hợp trong routine hằng ngày.`;
}

function buildGeneratedDescription(product: ProductDetail, meta: Record<string, unknown>) {
  const benefits = typeof meta.benefits === "string" && meta.benefits.trim()
    ? meta.benefits.trim()
    : "giúp lớp chăm sóc/trang điểm trông chỉn chu, tự nhiên hơn";
  const ingredients = typeof meta.ingredients === "string" && meta.ingredients.trim()
    ? meta.ingredients.trim()
    : "công thức được tuyển chọn để mang lại cảm giác dễ dùng, ổn định và thân thiện với routine cá nhân";
  const howToUse = typeof meta.howToUse === "string" && meta.howToUse.trim()
    ? meta.howToUse.trim()
    : "Dùng một lượng vừa đủ sau bước làm sạch hoặc theo đúng vị trí trong routine. Với sản phẩm trang điểm, tán từng lớp mỏng để kiểm soát độ lên màu.";

  return `
    <p><strong>Điểm nổi bật:</strong> ${benefits}.</p>
    <p><strong>Thành phần / công thức:</strong> ${ingredients}.</p>
    <p><strong>Cách dùng gợi ý:</strong> ${howToUse}</p>
    <p><strong>Lưu ý:</strong> Bảo quản nơi khô ráo, tránh nắng trực tiếp. Ngưng dùng nếu da có dấu hiệu kích ứng bất thường.</p>
  `;
}

export function ProductDetailContainer({ product, userLoggedIn: _userLoggedIn }: Props) {
  const { success: toastSuccess, error: toastError } = useToast();
  const [activeImageIndex, setActiveImageIndex] = useState(0);

  // Group options from variants
  const colorMap = useMemo(() => {
    const map = new Map<string, { variantId: bigint; price: bigint; compareAtPrice: bigint | null; imagePath: string | null }>();
    product.variants.forEach((v, idx) => {
      if (!v.optionValues || typeof v.optionValues !== "object") return;
      const ov = v.optionValues as Record<string, unknown>;
      let colorName = "";
      for (const [k, val] of Object.entries(ov)) {
        if (detectGroup(k) === "color") {
          colorName = String(val).trim();
          break;
        }
      }
      if (colorName && !map.has(colorName)) {
        const imgPath = v.images?.[0]?.path || product.images[idx % Math.max(1, product.images.length)]?.path || null;
        map.set(colorName, {
          variantId: v.id,
          price: v.price,
          compareAtPrice: v.compareAtPrice,
          imagePath: imgPath,
        });
      }
    });
    return map;
  }, [product.variants, product.images]);

  const displayImages = useMemo(() => {
    const imgs = [...product.images];
    for (const [, info] of colorMap.entries()) {
      if (info.imagePath && !imgs.some((img) => img.path === info.imagePath)) {
        imgs.push({
          id: BigInt(Date.now() + Math.floor(Math.random() * 1000000)),
          path: info.imagePath,
          isPrimary: false,
        });
      }
    }
    return imgs;
  }, [product.images, colorMap]);

  const sizeMap = useMemo(() => {
    const set = new Set<string>();
    for (const v of product.variants) {
      if (!v.optionValues || typeof v.optionValues !== "object") continue;
      const ov = v.optionValues as Record<string, unknown>;
      for (const [k, val] of Object.entries(ov)) {
        if (detectGroup(k) === "size") {
          set.add(String(val).trim());
        }
      }
    }
    return [...set].sort();
  }, [product.variants]);

  const colors = useMemo(() => [...colorMap.keys()].sort(), [colorMap]);
  const sizes = sizeMap;

  const [selectedColor, setSelectedColor] = useState(colors[0] ?? "");
  const [selectedSize, setSelectedSize] = useState(sizes[0] ?? "");
  const [qty, setQty] = useState(1);
  const [isWishlisted, setIsWishlisted] = useState(false);
  const [wishlistToggling, setWishlistToggling] = useState(false);

  // Re-sync image when color changes
  useEffect(() => {
    if (!selectedColor) return;
    const colorInfo = colorMap.get(selectedColor);
    if (colorInfo?.imagePath) {
      // Find index of this image in display images
      const idx = displayImages.findIndex((img) => img.path === colorInfo.imagePath);
      if (idx !== -1) {
        setActiveImageIndex(idx);
      }
    }
  }, [selectedColor, colorMap, displayImages]);

  // Find currently active variant matching both color and size
  const activeVariant = useMemo(() => {
    for (const v of product.variants) {
      if (!v.optionValues || typeof v.optionValues !== "object") continue;
      const ov = v.optionValues as Record<string, unknown>;
      let colorVal = "";
      let sizeVal = "";
      for (const [k, val] of Object.entries(ov)) {
        const group = detectGroup(k);
        const strVal = String(val).trim();
        if (group === "color") colorVal = strVal;
        else if (group === "size") sizeVal = strVal;
      }
      if ((!selectedColor || colorVal === selectedColor) && (!selectedSize || sizeVal === selectedSize)) {
        return v;
      }
    }
    // Fallback if size isn't matched exactly
    if (selectedColor) {
      for (const v of product.variants) {
        if (!v.optionValues || typeof v.optionValues !== "object") continue;
        const ov = v.optionValues as Record<string, unknown>;
        let colorVal = "";
        for (const [k, val] of Object.entries(ov)) {
          if (detectGroup(k) === "color") colorVal = String(val).trim();
        }
        if (colorVal === selectedColor) return v;
      }
    }
    return product.variants.find((v) => v.isDefault) ?? product.variants[0] ?? null;
  }, [product.variants, selectedColor, selectedSize]);

  // Handle wishlisting
  async function handleWishlistToggle() {
    setWishlistToggling(true);
    const fd = new FormData();
    fd.append("productId", product.id.toString());
    if (activeVariant) fd.append("productVariantId", activeVariant.id.toString());
    const result = await toggleWishlistAction(fd);
    setWishlistToggling(false);
    if (result.ok) {
      setIsWishlisted(result.added);
      toastSuccess(result.added ? "Đã lưu vào danh sách yêu thích!" : "Đã xóa khỏi danh sách yêu thích!");
    } else {
      toastError(result.message || "Không thể cập nhật danh sách yêu thích.");
    }
  }

  // Handle add-to-cart action
  const [cartState, cartAction, cartPending] = useActionState(
    (_s: CommerceActionResult | null, formData: FormData) => addToCartAction(formData),
    null
  );

  useEffect(() => {
    if (cartState?.ok && cartState.redirectTo) {
      window.location.href = cartState.redirectTo;
    }
  }, [cartState]);

  // Specs extraction
  const meta = (product.meta ?? {}) as Record<string, unknown>;
  const detailRows = [
    ["Thương hiệu", meta.brand],
    ["Dung tích / Khối lượng", meta.volume],
    ["Loại da phù hợp", meta.skinType],
    ["Xuất xứ", meta.origin],
    ["Thành phần nổi bật", meta.ingredients],
    ["Công dụng", meta.benefits],
    ["Hướng dẫn sử dụng", meta.howToUse],
  ].filter(([, value]) => typeof value === "string" && value.trim().length > 0) as Array<[string, string]>;

  const sourceUrl = typeof meta.sourceUrl === "string" && meta.sourceUrl.startsWith("http") ? meta.sourceUrl : null;
  const displayExcerpt = product.excerpt && stripHtml(product.excerpt).length >= 80
    ? product.excerpt
    : buildProductIntro(product, meta);
  const displayDescription = product.description && stripHtml(product.description).length >= 160
    ? product.description
    : buildGeneratedDescription(product, meta);

  // Price calculation
  const currentPrice = activeVariant ? activeVariant.price : product.priceMin;
  const currentComparePrice = activeVariant ? activeVariant.compareAtPrice : product.compareAtPriceMin;
  const pct = discountPercent(currentPrice, currentComparePrice);

  const priceDisplay = formatCurrency(currentPrice);
  const compareAtDisplay = currentComparePrice && currentComparePrice > (currentPrice ?? 0n) ? formatCurrency(currentComparePrice) : null;

  // Magnification Zoom Handlers
  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const container = e.currentTarget;
    const rect = container.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    const img = container.querySelector("img");
    if (img) {
      img.style.transformOrigin = `${x}% ${y}%`;
      img.style.transform = "scale(1.8)";
    }
  };

  const handleMouseLeave = (e: React.MouseEvent<HTMLDivElement>) => {
    const container = e.currentTarget;
    const img = container.querySelector("img");
    if (img) {
      img.style.transform = "scale(1)";
      img.style.transformOrigin = "center center";
    }
  };

  const mainImgUrl = imageUrl(displayImages[activeImageIndex]?.path);

  return (
    <div className="product-detail-page__layout container-shell grid grid-cols-1 md:grid-cols-2 gap-8 items-start md:gap-12 mt-6">
      {/* LEFT COLUMN: Zoom gallery and thumbnails */}
      <div className="product-detail-page__gallery flex flex-col gap-4">
        <div
          className="product-detail-page__main-img relative aspect-[3/4] w-full overflow-hidden rounded-2xl bg-zinc-50 border border-zinc-100 cursor-zoom-in"
          onMouseMove={handleMouseMove}
          onMouseLeave={handleMouseLeave}
        >
          {mainImgUrl ? (
            <Image
              src={mainImgUrl}
              alt={product.name}
              fill
              priority
              sizes="(max-width: 768px) 100vw, 50vw"
              className="object-cover transition-transform duration-200"
            />
          ) : (
            <div className="flex h-full items-center justify-center text-zinc-400 font-medium">
              Không có hình ảnh
            </div>
          )}
          {pct != null && pct > 0 ? (
            <span className="absolute top-4 left-4 bg-rose-600 text-white text-xs font-black px-2.5 py-1 rounded shadow">
              -{pct}%
            </span>
          ) : null}
        </div>

        {/* Thumbnails */}
        {displayImages.length > 1 && (
          <div className="flex items-center gap-2.5 overflow-x-auto py-1 scrollbar-thin">
            {displayImages.map((img, i) => {
              const url = imageUrl(img.path);
              const isActive = i === activeImageIndex;
              return url ? (
                <button
                  key={img.id.toString()}
                  type="button"
                  onClick={() => setActiveImageIndex(i)}
                  className={`relative w-20 aspect-[3/4] rounded-lg overflow-hidden border-2 bg-zinc-50 flex-shrink-0 transition-all ${
                    isActive ? "border-rose-500 ring-2 ring-rose-500/20" : "border-zinc-200 hover:border-zinc-400"
                  }`}
                >
                  <Image src={url} alt="" fill sizes="100px" className="object-cover" />
                </button>
              ) : null;
            })}
          </div>
        )}
      </div>

      {/* RIGHT COLUMN: Info, swatch buttons, details */}
      <div className="product-detail-page__info flex flex-col gap-5">
        <div>
          <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider">
            <span className="text-zinc-400">{product.primaryCategory?.name ?? "Lumi Beauty"}</span>
          </div>
          <h1 className="text-2xl md:text-3xl font-black text-zinc-900 mt-1 leading-tight">
            {product.name}
          </h1>
        </div>

        {/* Pricing line */}
        <div className="bg-rose-50/50 p-4 rounded-2xl flex items-baseline gap-3 flex-wrap border border-rose-100/30">
          <span className="text-2xl font-black text-rose-600">{priceDisplay}</span>
          {compareAtDisplay && (
            <>
              <span className="text-sm text-zinc-400 line-through font-semibold">{compareAtDisplay}</span>
              {pct != null && pct > 0 && (
                <span className="text-[10px] bg-rose-600 text-white font-extrabold px-1.5 py-0.5 rounded uppercase">
                  Sale
                </span>
              )}
            </>
          )}
        </div>

        {displayExcerpt && (
          <p className="text-sm text-zinc-500 leading-relaxed italic">
            &ldquo;{displayExcerpt}&rdquo;
          </p>
        )}

        <form action={cartAction} className="flex flex-col gap-5">
          <input type="hidden" name="productId" value={product.id.toString()} />
          <input type="hidden" name="returnTo" value="/cart" />
          <input type="hidden" name="productVariantId" value={activeVariant?.id.toString() ?? ""} />
          <input type="hidden" name="quantity" value={qty} />

          {/* Shopee-style Variant Color Selector */}
          {colors.length > 0 && (
            <div className="flex flex-col gap-2">
              <span className="text-xs font-black text-zinc-700 uppercase tracking-wider">
                Màu sắc: <span className="text-rose-600 font-bold ml-1">{selectedColor}</span>
              </span>
              <div className="flex flex-wrap gap-2.5">
                {colors.map((colorName) => {
                  const isActive = selectedColor === colorName;
                  const colorInfo = colorMap.get(colorName);
                  const thumbUrl = colorInfo?.imagePath ? imageUrl(colorInfo.imagePath) : null;
                  
                  return (
                    <button
                      key={colorName}
                      type="button"
                      onClick={() => setSelectedColor(colorName)}
                      className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-bold transition-all select-none ${
                        isActive
                          ? "border-rose-600 bg-rose-50/30 text-rose-600 shadow-sm ring-1 ring-rose-600/10"
                          : "border-zinc-200 bg-white text-zinc-700 hover:border-zinc-400"
                      }`}
                    >
                      {thumbUrl ? (
                        <div className="relative w-5 h-5 rounded overflow-hidden border border-zinc-100 flex-shrink-0">
                          <Image src={thumbUrl} alt="" fill className="object-cover" />
                        </div>
                      ) : (
                        <div className="w-5 h-5 rounded bg-rose-100 flex-shrink-0" />
                      )}
                      <span>{colorName}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Size / Weight Selector */}
          {sizes.length > 0 && (
            <div className="flex flex-col gap-2">
              <span className="text-xs font-black text-zinc-700 uppercase tracking-wider">
                Phân loại / Dung tích: <span className="text-rose-600 font-bold ml-1">{selectedSize}</span>
              </span>
              <div className="flex flex-wrap gap-2.5">
                {sizes.map((sizeName) => {
                  const isActive = selectedSize === sizeName;
                  return (
                    <button
                      key={sizeName}
                      type="button"
                      onClick={() => setSelectedSize(sizeName)}
                      className={`px-4 py-2 rounded-xl border text-xs font-bold transition-all ${
                        isActive
                          ? "border-rose-600 bg-rose-50/30 text-rose-600 shadow-sm ring-1 ring-rose-600/10"
                          : "border-zinc-200 bg-white text-zinc-700 hover:border-zinc-400"
                      }`}
                    >
                      {sizeName}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Quantity Stepper & Add to Cart */}
          <div className="flex flex-col gap-2">
            <span className="text-xs font-black text-zinc-700 uppercase tracking-wider">
              Số lượng
            </span>
            <div className="flex items-center gap-3">
              <div className="qty-stepper flex items-center border border-zinc-200 rounded-xl overflow-hidden bg-zinc-50 w-fit">
                <button
                  type="button"
                  className="w-10 h-10 flex items-center justify-center font-bold text-zinc-600 hover:bg-zinc-100 transition-colors"
                  onClick={() => setQty((q) => Math.max(1, q - 1))}
                >
                  −
                </button>
                <input
                  type="text"
                  value={qty}
                  readOnly
                  className="w-12 text-center bg-transparent border-none text-sm font-bold text-zinc-800"
                />
                <button
                  type="button"
                  className="w-10 h-10 flex items-center justify-center font-bold text-zinc-600 hover:bg-zinc-100 transition-colors"
                  onClick={() => setQty((q) => q + 1)}
                >
                  +
                </button>
              </div>

              {/* Stock status indicator */}
              <span className="text-xs text-zinc-500 font-medium">
                {activeVariant?.stockQuantity != null
                  ? `${activeVariant.stockQuantity} sản phẩm có sẵn`
                  : product.stockStatus === "instock"
                  ? "Sẵn hàng"
                  : "Đặt trước"}
              </span>
            </div>
          </div>

          {/* Action Row */}
          <div className="flex gap-3.5 mt-2">
            <button
              type="submit"
              disabled={cartPending || product.stockStatus !== "instock"}
              className="flex-1 btn-primary flex items-center justify-center gap-2 h-12 rounded-xl font-bold bg-rose-600 text-white shadow-lg shadow-rose-600/15 hover:bg-rose-700 transition-all hover:scale-[1.01]"
            >
              <ShoppingBag size={18} />
              {cartPending ? "Đang thêm vào giỏ..." : "Thêm vào giỏ hàng"}
            </button>

            <button
              type="button"
              onClick={handleWishlistToggle}
              disabled={wishlistToggling}
              className={`w-12 h-12 flex items-center justify-center border rounded-xl shadow-sm transition-all hover:scale-[1.02] ${
                isWishlisted
                  ? "border-rose-200 bg-rose-50 text-rose-500"
                  : "border-zinc-200 bg-white text-zinc-400 hover:text-zinc-600 hover:border-zinc-300"
              }`}
            >
              <Heart size={20} fill={isWishlisted ? "currentColor" : "none"} />
            </button>
          </div>
        </form>

        {/* Shipping & trust indicators */}
        <div className="border-t border-b border-zinc-100 py-3.5 flex flex-col gap-2">
          <div className="flex items-center gap-2 text-xs text-zinc-600 font-medium">
            <Truck size={15} className="text-rose-500 flex-shrink-0" />
            <span>Giao hàng nhanh 2–5 ngày toàn quốc. Miễn phí từ 500K</span>
          </div>
          <div className="flex items-center gap-2 text-xs text-zinc-600 font-medium">
            <ShieldCheck size={15} className="text-rose-500 flex-shrink-0" />
            <span>Đổi trả miễn phí trong 30 ngày (tem nguyên vẹn)</span>
          </div>
        </div>

        {/* Specifications specs list */}
        {detailRows.length > 0 && (
          <div className="flex flex-col gap-3 mt-1">
            <h3 className="text-sm font-black text-zinc-800 uppercase tracking-wider">
              Chi tiết sản phẩm
            </h3>
            <dl className="grid grid-cols-1 gap-2 bg-zinc-50 p-4 rounded-2xl border border-zinc-100">
              {detailRows.map(([label, value]) => (
                <div key={label} className="grid grid-cols-3 gap-2 py-1 border-b border-zinc-200/40 last:border-0">
                  <dt className="text-xs font-bold text-zinc-400">{label}</dt>
                  <dd className="text-xs font-bold text-zinc-700 col-span-2 leading-relaxed">{value}</dd>
                </div>
              ))}
            </dl>
            {sourceUrl && (
              <Link
                href={sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs text-zinc-400 underline hover:text-rose-500 mt-0.5"
              >
                Nguồn sản phẩm kiểm chứng
              </Link>
            )}
          </div>
        )}

        {/* Product Description */}
        {displayDescription && (
          <div className="flex flex-col gap-3 mt-1">
            <h3 className="text-sm font-black text-zinc-800 uppercase tracking-wider">
              Mô tả chi tiết
            </h3>
            <div
              className="text-xs font-bold text-zinc-600 leading-relaxed space-y-3 prose max-w-none"
              dangerouslySetInnerHTML={{ __html: displayDescription }}
            />
          </div>
        )}

        {/* Tag list */}
        {product.tagRelations.length > 0 && (
          <div className="flex flex-wrap gap-2 mt-2">
            {product.tagRelations.map((tr) => (
              <Link
                key={tr.id.toString()}
                href={`/shop?tag=${tr.tag.slug}`}
                className="text-xs font-bold bg-zinc-100 hover:bg-rose-50 hover:text-rose-600 text-zinc-500 px-3 py-1 rounded-lg transition-colors"
              >
                #{tr.tag.name}
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
