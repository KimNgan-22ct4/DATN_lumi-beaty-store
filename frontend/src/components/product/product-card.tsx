import Link from "next/link";
import Image from "next/image";
import { imageUrl } from "@/lib/utils";
import {
  discountPercent,
  formatCurrency,
  isProductNew,
  swatchColorsFromVariants,
} from "@/lib/utils";
import {
  ProductAddToCart,
  ProductAddToWishlist,
} from "@/components/product/product-quick-action";

type ProductCardProps = {
  variant?: "default" | "catalog";
  product: {
    id: bigint;
    name: string;
    slug: string;
    priceMin: bigint | null;
    priceMax: bigint | null;
    compareAtPriceMin?: bigint | null;
    compareAtPriceMax?: bigint | null;
    stockStatus: string;
    publishedAt?: Date | string | null;
    isFeatured?: boolean;
    primaryCategory?: { name: string } | null;
    images?: { path: string }[];
    variants?: Array<{
      id: bigint;
      title: string | null;
      sku: string | null;
      price: bigint;
      compareAtPrice: bigint | null;
      stockQuantity: number | null;
      stockStatus: string;
      isDefault: boolean;
      optionValues?: any;
    }>;
    meta?: unknown;
    salesCount?: number;
    rating?: number;
  };
};

export function ProductCard({ product, variant = "default" }: ProductCardProps) {
  if (variant === "catalog") {
    return <ProductCardCatalog product={product} />;
  }
  return <ProductCardDefault product={product} />;
}

function ProductCardDefault({ product }: { product: ProductCardProps["product"] }) {
  const image = imageUrl(product.images?.[0]?.path);
  const pMin = product.priceMin != null ? Number(product.priceMin) : 0;
  const pMax = product.priceMax != null ? Number(product.priceMax) : 0;
  const cMin = product.compareAtPriceMin != null ? Number(product.compareAtPriceMin) : 0;

  const price =
    pMax > 0 && pMax !== pMin
      ? `${formatCurrency(product.priceMin)} - ${formatCurrency(product.priceMax)}`
      : formatCurrency(product.priceMin);

  const variantId = product.variants?.[0]?.id;
  const meta = (product.meta ?? {}) as Record<string, unknown>;
  const brand = typeof meta.brand === "string" ? meta.brand : "Lumi Beauty";
  const pct = discountPercent(product.priceMin, product.compareAtPriceMin ?? null);
  const showCompare = cMin > 0 && pMin > 0 && cMin > pMin;

  return (
    <article className="product-card">
      <Link href={`/product/${product.slug}`} className="product-card__media relative block">
        {pct != null && pct > 0 ? (
          <span className="absolute top-3 left-3 z-10 bg-rose-600 text-white text-[10px] font-extrabold px-2 py-0.5 rounded shadow-sm">
            -{pct}%
          </span>
        ) : null}
        {image ? (
          <Image
            src={image}
            alt={product.name}
            width={400}
            height={500}
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
            style={{ objectFit: "cover" }}
          />
        ) : (
          <div className="flex h-full items-center justify-center text-sm uppercase tracking-[0.2em] text-zinc-400">
            Lumi Beauty
          </div>
        )}
      </Link>

      <div className="product-card__body">
        <div className="flex items-center justify-between gap-3">
          <span className="marketing-text text-rose-600 font-extrabold tracking-wider">
            {brand}
          </span>
          <span
            className={`badge ${
              product.stockStatus === "instock" ? "badge-success" : "badge-warning"
            }`}
          >
            {product.stockStatus === "instock" ? "Sẵn hàng" : "Đặt trước"}
          </span>
        </div>

        <Link href={`/product/${product.slug}`} className="product-title mt-1">
          {product.name}
        </Link>
        <div className="price-line mt-auto pt-2">
          {showCompare ? (
            <>
              <span className="price-original">
                {formatCurrency(product.compareAtPriceMin)}
              </span>
              <span className="price-current !text-rose-600">
                {formatCurrency(product.priceMin)}
              </span>
            </>
          ) : (
            <span className="text-sm font-extrabold uppercase tracking-[0.12em]">
              {price}
            </span>
          )}
        </div>

        <div className="pt-2 flex items-center gap-2">
          <ProductAddToCart
            productId={product.id}
            variantId={variantId}
            variants={product.variants}
            productName={product.name}
            productImages={product.images}
            returnTo="/cart"
          />
          <ProductAddToWishlist
            productId={product.id}
            variantId={variantId}
            returnTo="/wishlist"
            className="btn-ghost !rounded-full !p-3"
          />
        </div>
      </div>
    </article>
  );
}

function ProductCardCatalog({ product }: { product: ProductCardProps["product"] }) {
  const imgs = product.images ?? [];
  const main = imageUrl(imgs[0]?.path);
  const imgTotal = Math.max(1, imgs.filter((i) => i.path).length);
  const pct = discountPercent(product.priceMin, product.compareAtPriceMin ?? null);
  const showNew =
    pct == null && (product.isFeatured === true || isProductNew(product.publishedAt ?? null));

  const pMin = product.priceMin != null ? Number(product.priceMin) : 0;
  const pMax = product.priceMax != null ? Number(product.priceMax) : 0;
  const cMin = product.compareAtPriceMin != null ? Number(product.compareAtPriceMin) : 0;

  const displayPrice =
    pMax > 0 && pMin > 0 && pMax !== pMin
      ? `${formatCurrency(product.priceMin)} – ${formatCurrency(product.priceMax)}`
      : formatCurrency(product.priceMin);

  const compare =
    cMin > 0 && pMin > 0 && cMin > pMin
      ? formatCurrency(product.compareAtPriceMin)
      : null;

  const variantId = product.variants?.[0]?.id;
  const swatches = swatchColorsFromVariants(product.variants ?? [], 4);
  const totalV = product.variants?.length ?? 0;
  const moreSwatches =
    totalV > swatches.length ? totalV - swatches.length : 0;

  const hot = product.isFeatured === true;
  const starFilled = Math.round(product.rating ?? 0);
  const hasRating = product.rating != null && starFilled > 0;

  const meta = (product.meta ?? {}) as Record<string, unknown>;
  const brand = typeof meta.brand === "string" ? meta.brand : "Lumi Beauty";
  const colorsCount = Array.isArray(meta.colors) ? meta.colors.length : (product.variants?.length ?? 0);

  return (
    <article className="product-card product-card--catalog group relative flex flex-col bg-white rounded-2xl border border-zinc-100 overflow-hidden transition-all duration-300 hover:shadow-xl hover:-translate-y-1 h-full">
      <div className="product-card__media product-card__media--catalog product-card__media--plp relative aspect-[3/4] overflow-hidden bg-zinc-50">
        <Link href={`/product/${product.slug}`} className="product-card__media-link block w-full h-full relative" tabIndex={-1}>
          {main ? (
            <Image
              src={main}
              alt={product.name}
              fill
              sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
              className="object-cover transition-transform duration-700 group-hover:scale-105"
            />
          ) : (
            <div className="product-card__media-placeholder flex items-center justify-center h-full text-[10px] tracking-widest text-zinc-400 uppercase">
              Lumi Beauty
            </div>
          )}
        </Link>

        <div
          className="product-card__badges absolute top-3 left-3 z-10 flex flex-col gap-1.5 pointer-events-none"
          aria-hidden={!((pct != null && pct > 0) || showNew || hot)}
        >
          {pct != null && pct > 0 ? (
            <span className="product-card__badge product-card__badge--sale bg-rose-600 text-white text-[10px] font-extrabold px-2 py-0.5 rounded shadow-sm">-{pct}%</span>
          ) : null}
          {hot ? (
            <span className="product-card__badge product-card__badge--hot bg-amber-500 text-white text-[10px] font-extrabold px-2 py-0.5 rounded shadow-sm">NỔI BẬT</span>
          ) : null}
          {showNew ? (
            <span className="product-card__badge product-card__badge--new bg-emerald-500 text-white text-[10px] font-extrabold px-2 py-0.5 rounded shadow-sm">MỚI</span>
          ) : null}
        </div>

        {imgTotal > 1 ? (
          <span className="product-card__img-count absolute top-3 right-3 z-10 bg-black/60 text-white text-[10px] font-bold px-1.5 py-0.5 rounded">
            1/{imgTotal}
          </span>
        ) : null}

        <div className="product-card__quick-actions product-card__quick-actions--plp absolute right-3 bottom-3 z-10 flex flex-col gap-1.5 opacity-0 group-hover:opacity-100 transition-opacity duration-300">
          <ProductAddToWishlist
            productId={product.id}
            variantId={variantId}
            returnTo="/wishlist"
            className="product-card__action-btn product-card__action-btn--wishlist flex items-center justify-center w-9 h-9 rounded-full bg-white/95 text-zinc-700 shadow hover:bg-rose-50 hover:text-rose-500 transition-colors"
          />
          <ProductAddToCart
            productId={product.id}
            variantId={variantId}
            variants={product.variants}
            productName={product.name}
            productImages={product.images}
            returnTo="/cart"
          />
        </div>
      </div>

      <div className="product-card__body product-card__body--catalog p-4 flex flex-col flex-1 gap-1.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10px] font-extrabold text-rose-600 uppercase tracking-widest">
            {brand}
          </span>
          {colorsCount > 0 && (
            <span className="text-[10px] bg-rose-50 text-rose-600 px-2 py-0.5 rounded-full font-bold">
              {colorsCount} màu có sẵn
            </span>
          )}
        </div>
        
        <Link href={`/product/${product.slug}`} className="product-card__title-link text-sm font-bold text-zinc-800 line-clamp-2 hover:text-rose-500 transition-colors duration-200">
          {product.name}
        </Link>
        
        <div className="flex items-center justify-between gap-2">
          {hasRating ? (
            <div className="product-card__stars flex gap-0.5 text-xs" aria-label={`${starFilled}/5 sao`}>
              {Array.from({ length: 5 }).map((_, i) => (
                <span key={i} className={i < starFilled ? "text-amber-400" : "text-zinc-200"}>
                  ★
                </span>
              ))}
            </div>
          ) : (
            <div className="w-1" />
          )}
          {product.salesCount != null && product.salesCount > 0 && (
            <span className="text-[11px] text-zinc-500 font-medium">
              Đã bán {product.salesCount}
            </span>
          )}
        </div>
        
        <div className="product-card__prices flex items-baseline gap-2 mt-auto pt-1">
          <span className="product-card__price-sale text-sm font-black text-rose-600">{displayPrice}</span>
          {compare ? (
            <span className="product-card__price-compare text-xs text-zinc-400 line-through font-medium">{compare}</span>
          ) : null}
        </div>
      </div>
    </article>
  );
}
