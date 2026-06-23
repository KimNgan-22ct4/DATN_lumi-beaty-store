"use client";

import { useState, useCallback, useTransition } from "react";
import Link from "next/link";
import Image from "next/image";
import { Search, Pencil, Trash2 } from "lucide-react";
import { deleteProductAction } from "@/app/actions/admin-products";
import { useToast } from "@/components/ui/toast-provider";

type Category = { id: bigint; name: string; parentId: bigint | null };
type ProductImage = { isPrimary: boolean; path: string };

type ProductRow = {
  id: bigint;
  name: string;
  slug: string;
  sku: string | null;
  type: string;
  status: string;
  stockStatus: string;
  priceMin: bigint | null;
  primaryCategory: { name: string } | null;
  images: ProductImage[];
  variants: { id: bigint; stockQuantity: number | null }[];
};

type Props = {
  initialProducts: ProductRow[];
  totalCount: number;
  categories: Category[];
};

function initStocks(products: ProductRow[]): Record<string, number> {
  const map: Record<string, number> = {};
  for (const p of products) {
    map[p.id.toString()] = p.variants.reduce((s, v) => s + (v.stockQuantity ?? 0), 0);
  }
  return map;
}

export function AdminProductListClient({ initialProducts, totalCount, categories }: Props) {
  const [allProducts, setAllProducts] = useState<ProductRow[]>(initialProducts);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [filtered, setFiltered] = useState<ProductRow[]>(initialProducts);
  const [stocks, setStocks] = useState<Record<string, number>>(() => initStocks(initialProducts));
  const [saving, setSaving] = useState<Set<string>>(new Set());
  const [isDeleting, startDeleteTransition] = useTransition();
  const { success: toastSuccess, error: toastError } = useToast();

  const PAGE_SIZE = 10;
  const [page, setPage] = useState(1);
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paged = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  function applyFilters(newQuery: string, newStatus: string, newCatId: string) {
    let result = [...allProducts];
    if (newQuery) {
      const q = newQuery.toLowerCase();
      result = result.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.slug.toLowerCase().includes(q) ||
          (p.sku ?? "").toLowerCase().includes(q),
      );
    }
    if (newStatus) result = result.filter((p) => p.status === newStatus);
    if (newCatId) {
      result = result.filter(
        (p) => p.primaryCategory?.name === categories.find((c) => c.id.toString() === newCatId)?.name,
      );
    }
    setFiltered(result);
    setPage(1);
  }

  const handleDelete = useCallback((productId: string) => {
    if (!window.confirm("Bạn có chắc chắn muốn xóa vĩnh viễn sản phẩm này?")) return;

    startDeleteTransition(async () => {
      const fd = new FormData();
      fd.append("productId", productId);
      try {
        const result = await deleteProductAction(null, fd);
        if (result.ok) {
          toastSuccess("Sản phẩm đã được xóa thành công.");
          setAllProducts((prev) => prev.filter((p) => p.id.toString() !== productId));
          setFiltered((prev) => prev.filter((p) => p.id.toString() !== productId));
        } else {
          toastError(result.message || "Không thể xóa sản phẩm.");
        }
      } catch (err) {
        console.error(err);
        toastError("Đã xảy ra lỗi khi xóa sản phẩm.");
      }
    });
  }, [toastSuccess, toastError]);

  const saveStock = useCallback(async (productId: string, qty: number) => {
    setSaving((prev) => new Set(prev).add(productId));
    try {
      await fetch(`/api/admin/products/${productId}/stock`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ qty }),
      });
    } finally {
      setSaving((prev) => {
        const next = new Set(prev);
        next.delete(productId);
        return next;
      });
    }
  }, []);

  function handleDelta(productId: string, delta: number) {
    setStocks((prev) => {
      const next = Math.max(0, (prev[productId] ?? 0) + delta);
      saveStock(productId, next);
      return { ...prev, [productId]: next };
    });
  }

  function handleQtyInput(productId: string, raw: string) {
    const val = parseInt(raw, 10);
    if (isNaN(val) || val < 0) return;
    setStocks((prev) => ({ ...prev, [productId]: val }));
    saveStock(productId, val);
  }

  return (
    <div className="grid gap-4">
      {/* Filters */}
      <div className="admin-list-filters">
        <div className="admin-list-filters__search">
          <Search size={15} />
          <input
            type="search"
            placeholder="Tìm tên, slug, SKU…"
            value={query}
            onChange={(e) => { setQuery(e.target.value); applyFilters(e.target.value, status, categoryId); }}
            className="form-input"
          />
        </div>
        <select
          className="form-input"
          value={status}
          onChange={(e) => { setStatus(e.target.value); applyFilters(query, e.target.value, categoryId); }}
        >
          <option value="">Tất cả trạng thái</option>
          <option value="published">Xuất bản</option>
          <option value="pending">Chờ duyệt</option>
          <option value="draft">Nháp</option>
        </select>
        <select
          className="form-input"
          value={categoryId}
          onChange={(e) => { setCategoryId(e.target.value); applyFilters(query, status, e.target.value); }}
        >
          <option value="">Tất cả danh mục</option>
          {categories.map((cat) => (
            <option key={cat.id.toString()} value={cat.id.toString()}>{cat.name}</option>
          ))}
        </select>
        <span className="admin-list-count">{filtered.length} / {totalCount} sản phẩm</span>
      </div>

      {/* Table */}
      <div className="panel overflow-hidden">
        <table className="admin-table">
          <thead>
            <tr>
              <th style={{ width: 64 }}>Hình</th>
              <th>Tên</th>
              <th>Danh mục</th>
              <th>Giá</th>
              <th style={{ minWidth: 160 }}>Số lượng tồn kho</th>
              <th>Trạng thái</th>
              <th style={{ width: 80 }}>Thao tác</th>
            </tr>
          </thead>
          <tbody>
            {paged.map((product) => {
              const pid = product.id.toString();
              const qty = stocks[pid] ?? 0;
              const isSaving = saving.has(pid);
              const inStock = qty > 0;

              return (
                <tr key={pid}>
                  {/* Hình */}
                  <td>
                    <Link href={`/admin/products/${pid}`}>
                      <div className="admin-product-thumb" style={{ position: "relative" }}>
                        {product.images[0] ? (
                          <Image
                            src={product.images[0].path}
                            alt={product.name}
                            fill
                            sizes="60px"
                            style={{ objectFit: "cover" }}
                          />
                        ) : (
                          <div className="admin-product-thumb__empty" />
                        )}
                      </div>
                    </Link>
                  </td>

                  {/* Tên */}
                  <td>
                    <Link href={`/admin/products/${pid}`} className="admin-product-name">
                      {product.name}
                    </Link>
                    <div className="admin-product-slug">{product.slug}</div>
                  </td>

                  {/* Danh mục */}
                  <td>{product.primaryCategory?.name ?? <span className="text-zinc-400">—</span>}</td>

                  {/* Giá */}
                  <td className="whitespace-nowrap">
                    {product.priceMin != null
                      ? new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(Number(product.priceMin))
                      : "—"}
                  </td>

                  {/* Số lượng tồn kho */}
                  <td>
                    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
                        <button
                          onClick={() => handleDelta(pid, -1)}
                          disabled={qty <= 0 || isSaving}
                          style={{
                            width: 28, height: 28, borderRadius: 6,
                            border: "1px solid var(--line)", background: "var(--panel)",
                            fontSize: 16, fontWeight: 700, cursor: qty <= 0 ? "not-allowed" : "pointer",
                            opacity: qty <= 0 ? 0.4 : 1, display: "flex", alignItems: "center", justifyContent: "center",
                          }}
                        >−</button>
                        <input
                          type="number"
                          min={0}
                          value={qty}
                          onChange={(e) => handleQtyInput(pid, e.target.value)}
                          disabled={isSaving}
                          style={{
                            width: 56, height: 28, textAlign: "center", borderRadius: 6,
                            border: "1px solid var(--line)", fontSize: "0.875rem",
                            fontWeight: 600, color: "var(--ink)",
                            background: isSaving ? "var(--panel)" : "white",
                          }}
                        />
                        <button
                          onClick={() => handleDelta(pid, 1)}
                          disabled={isSaving}
                          style={{
                            width: 28, height: 28, borderRadius: 6,
                            border: "1px solid var(--line)", background: "var(--panel)",
                            fontSize: 16, fontWeight: 700, cursor: "pointer",
                            display: "flex", alignItems: "center", justifyContent: "center",
                          }}
                        >+</button>
                      </div>
                      <span className={`badge ${inStock ? "badge--green" : "badge--red"}`} style={{ alignSelf: "flex-start" }}>
                        {inStock ? "Còn hàng" : "Đã hết"}
                      </span>
                    </div>
                  </td>

                  {/* Trạng thái xuất bản */}
                  <td>
                    <span className={`badge ${product.status === "published" ? "badge--green" : "badge--gray"}`}>
                      {product.status === "published" ? "Xuất bản" : product.status === "pending" ? "Chờ duyệt" : "Nháp"}
                    </span>
                  </td>

                  {/* Thao tác */}
                  <td>
                    <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                      <Link
                        href={`/admin/products/${pid}`}
                        title="Sửa sản phẩm"
                        style={{
                          display: "inline-flex", alignItems: "center", gap: 4,
                          padding: "5px 10px", borderRadius: 6, fontSize: "0.8rem",
                          fontWeight: 600, color: "var(--brand)",
                          border: "1px solid var(--brand)", whiteSpace: "nowrap",
                        }}
                      >
                        <Pencil size={13} /> Sửa
                      </Link>
                      <button
                        type="button"
                        onClick={() => handleDelete(pid)}
                        disabled={isDeleting}
                        title="Xóa sản phẩm"
                        style={{
                          display: "inline-flex", alignItems: "center", gap: 4,
                          padding: "5px 10px", borderRadius: 6, fontSize: "0.8rem",
                          fontWeight: 600, color: "var(--danger)",
                          border: "1px solid var(--danger)", whiteSpace: "nowrap",
                          background: "transparent", cursor: isDeleting ? "not-allowed" : "pointer",
                          opacity: isDeleting ? 0.6 : 1,
                        }}
                      >
                        <Trash2 size={13} /> Xóa
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
            {paged.length === 0 && (
              <tr>
                <td colSpan={7} className="text-center py-12 text-zinc-400">
                  Không tìm thấy sản phẩm nào.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="admin-pagination">
          <span className="admin-pagination__info">Trang {page} / {totalPages}</span>
          <div className="admin-pagination__btns">
            <button className="btn-secondary" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>
              ← Trước
            </button>
            <button className="btn-secondary" disabled={page >= totalPages} onClick={() => setPage((p) => Math.min(totalPages, p + 1))}>
              Sau →
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
