"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";

const SORT_OPTIONS = [
  { value: "default", label: "Thứ tự mặc định" },
  { value: "featured", label: "Nổi bật" },
  { value: "price_asc", label: "Giá tăng dần" },
  { value: "price_desc", label: "Giá giảm dần" },
] as const;

export function ShopSortSelect({ currentSort = "default" }: { currentSort?: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const normalized =
    currentSort === "newest" || currentSort === "default" || !currentSort?.length
      ? "default"
      : currentSort;
  const value = SORT_OPTIONS.some((o) => o.value === normalized)
    ? normalized
    : "default";

  return (
    <div className="shop-sort">
      <label htmlFor="shop-sort" className="shop-sort__label">
        Sắp xếp
      </label>
      <select
        id="shop-sort"
        className="shop-sort__select"
        value={value}
        onChange={(e) => {
          const next = new URLSearchParams(searchParams.toString());
          const v = e.target.value;
          if (v === "default" || v === "newest") {
            next.delete("sort");
          } else {
            next.set("sort", v);
          }
          next.delete("page");
          const q = next.toString();
          router.push(q ? `${pathname}?${q}` : pathname);
        }}
      >
        {SORT_OPTIONS.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}
