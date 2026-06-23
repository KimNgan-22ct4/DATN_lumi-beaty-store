"use client";

import { Columns2, Columns3, Grid2X2, LayoutList } from "lucide-react";
import { Suspense, useState, type ReactNode } from "react";
import { ShopSortSelect } from "@/components/shop/shop-sort-select";

type ColMode = "list" | "2" | "3" | "4";

export function ShopPlpRightColumn({
  children,
  start,
  end,
  total,
  currentSort,
}: {
  children: ReactNode;
  start: number;
  end: number;
  total: number;
  currentSort: string;
}) {
  const [cols, setCols] = useState<ColMode>("4");

  return (
    <div className="shop-plp-main">
      <div className="shop-plp-toolbar">
        <p className="shop-plp-toolbar__range">
          Đang hiển thị{" "}
          <strong>
            {start}-{end}
          </strong>{" "}
          trong số <strong>{total}</strong> mục
        </p>
        <div className="shop-plp-toolbar__layout" role="group" aria-label="Bố cục lưới">
          <button
            type="button"
            className={`shop-plp-layout-btn ${cols === "list" ? "is-active" : ""}`}
            aria-pressed={cols === "list"}
            aria-label="Danh sách"
            onClick={() => setCols("list")}
          >
            <LayoutList size={18} />
          </button>
          <button
            type="button"
            className={`shop-plp-layout-btn ${cols === "2" ? "is-active" : ""}`}
            aria-pressed={cols === "2"}
            aria-label="Hai cột"
            onClick={() => setCols("2")}
          >
            <Columns2 size={18} />
          </button>
          <button
            type="button"
            className={`shop-plp-layout-btn ${cols === "3" ? "is-active" : ""}`}
            aria-pressed={cols === "3"}
            aria-label="Ba cột"
            onClick={() => setCols("3")}
          >
            <Columns3 size={18} />
          </button>
          <button
            type="button"
            className={`shop-plp-layout-btn ${cols === "4" ? "is-active" : ""}`}
            aria-pressed={cols === "4"}
            aria-label="Bốn cột"
            onClick={() => setCols("4")}
          >
            <Grid2X2 size={18} />
          </button>
        </div>
        <Suspense fallback={<div className="shop-sort shop-sort--skeleton" aria-hidden />}>
          <ShopSortSelect currentSort={currentSort} />
        </Suspense>
      </div>

      <section className={`product-grid shop-plp-grid shop-plp-grid--cols-${cols}`}>
        {children}
      </section>
    </div>
  );
}
