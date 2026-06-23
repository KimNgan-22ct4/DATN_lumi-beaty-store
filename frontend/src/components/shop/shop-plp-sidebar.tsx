import Link from "next/link";
import Image from "next/image";
import { Suspense } from "react";
import {
  ShopPlpCategoryFilter,
  ShopPlpClearFilters,
  ShopPlpColorFilter,
  ShopPlpPriceFilter,
  ShopPlpSizeFilter,
  ShopPlpRatingFilter,
  type ShopCategoryNavSerial,
} from "@/components/shop/shop-plp-filters";
import { formatCurrency, imageUrl } from "@/lib/utils";

type Popular = {
  id: bigint;
  name: string;
  slug: string;
  priceMin: bigint | null;
  images?: { path: string }[];
};

function FilterSidebarSkeleton() {
  return (
    <div className="shop-sidebar" aria-hidden>
      <div className="shop-filter-block">
        <h3 className="shop-filter-block__title">Danh mục</h3>
        <div className="h-4 w-24 animate-pulse rounded bg-zinc-200" />
      </div>
      <div className="shop-filter-block">
        <h3 className="shop-filter-block__title">Giá</h3>
      </div>
      <div className="shop-filter-block">
        <h3 className="shop-filter-block__title">Màu sắc</h3>
      </div>
      <div className="shop-filter-block">
        <h3 className="shop-filter-block__title">Kích thước</h3>
      </div>
    </div>
  );
}

export function ShopPlpSidebar({
  categoryTree,
  categoryCounts,
  priceBounds,
  facetColors,
  facetSizes,
  popular,
}: {
  categoryTree: ShopCategoryNavSerial[];
  categoryCounts: Record<string, number>;
  priceBounds: { min: number; max: number };
  facetColors: Array<{ label: string; count: number }>;
  facetSizes: Array<{ label: string; count: number }>;
  popular: Popular[];
}) {
  return (
    <Suspense fallback={<FilterSidebarSkeleton />}>
      <aside className="shop-sidebar">
        <ShopPlpCategoryFilter tree={categoryTree} counts={categoryCounts} />
        <ShopPlpPriceFilter bounds={priceBounds} />
        <ShopPlpColorFilter items={facetColors} />
        <ShopPlpSizeFilter items={facetSizes} />
        <ShopPlpRatingFilter />
        <ShopPlpClearFilters />

        <div className="shop-sidebar__popular">
          <h3 className="shop-filter-block__title">Sản phẩm phổ biến</h3>
          <ul className="shop-popular">
            {popular.map((p) => {
              const img = imageUrl(p.images?.[0]?.path);
              const price = formatCurrency(p.priceMin);
              return (
                <li key={p.id.toString()}>
                  <Link href={`/product/${p.slug}`} className="shop-popular__row">
                    <div className="shop-popular__thumb">
                      {img ? (
                        <Image src={img} alt="" width={56} height={56} />
                      ) : null}
                    </div>
                    <div className="shop-popular__meta">
                      <span className="shop-popular__name">{p.name}</span>
                      <span className="shop-popular__price">{price}</span>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      </aside>
    </Suspense>
  );
}
