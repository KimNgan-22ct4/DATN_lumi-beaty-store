"use client";

import { useState, useCallback, useTransition } from "react";
import Link from "next/link";
import { Search, Pencil, Trash2 } from "lucide-react";
import { deleteCategoryAction } from "@/app/actions/admin-products";
import { useToast } from "@/components/ui/toast-provider";

type CategoryRow = {
  id: bigint;
  name: string;
  slug: string;
  parentId: bigint | null;
  sortOrder: number;
  isActive: boolean;
};

type Props = {
  initialCategories: CategoryRow[];
};

export function AdminCategoryListClient({ initialCategories }: Props) {
  const [allCategories, setAllCategories] = useState<CategoryRow[]>(initialCategories);
  const [query, setQuery] = useState("");
  const [filtered, setFiltered] = useState<CategoryRow[]>(initialCategories);
  const [isDeleting, startDeleteTransition] = useTransition();
  const { success: toastSuccess, error: toastError } = useToast();

  const PAGE_SIZE = 15;
  const [page, setPage] = useState(1);
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paged = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  function applyFilters(newQuery: string) {
    let result = [...allCategories];
    if (newQuery) {
      const q = newQuery.toLowerCase();
      result = result.filter(
        (c) =>
          c.name.toLowerCase().includes(q) ||
          c.slug.toLowerCase().includes(q)
      );
    }
    setFiltered(result);
    setPage(1);
  }

  const handleDelete = useCallback((categoryId: string) => {
    if (!window.confirm("Bạn có chắc chắn muốn xóa danh mục này? Các danh mục con và sản phẩm thuộc danh mục này sẽ bị ngắt kết nối (parentId và primaryCategoryId sẽ được thiết lập thành NULL).")) return;

    startDeleteTransition(async () => {
      const fd = new FormData();
      fd.append("categoryId", categoryId);
      try {
        const result = await deleteCategoryAction(null, fd);
        if (result.ok) {
          toastSuccess("Danh mục đã được xóa thành công.");
          setAllCategories((prev) => prev.filter((c) => c.id.toString() !== categoryId));
          setFiltered((prev) => prev.filter((c) => c.id.toString() !== categoryId));
        } else {
          toastError(result.message || "Không thể xóa danh mục.");
        }
      } catch (err) {
        console.error(err);
        toastError("Đã xảy ra lỗi khi xóa danh mục.");
      }
    });
  }, [toastSuccess, toastError]);

  return (
    <div className="grid gap-4">
      {/* Filters */}
      <div className="admin-list-filters">
        <div className="admin-list-filters__search">
          <Search size={15} />
          <input
            type="search"
            placeholder="Tìm tên, slug..."
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              applyFilters(e.target.value);
            }}
            className="form-input"
          />
        </div>
        <span className="admin-list-count">{filtered.length} / {allCategories.length} danh mục</span>
      </div>

      {/* Table */}
      <div className="panel overflow-hidden">
        <table className="admin-table">
          <thead>
            <tr>
              <th style={{ width: 80 }} className="text-center">Thứ tự</th>
              <th>Tên danh mục</th>
              <th>Slug</th>
              <th>Danh mục cha</th>
              <th style={{ width: 120 }}>Trạng thái</th>
              <th style={{ width: 100 }} className="text-right">Thao tác</th>
            </tr>
          </thead>
          <tbody>
            {paged.map((cat) => {
              const cid = cat.id.toString();
              const parent = cat.parentId
                ? allCategories.find((c) => c.id.toString() === cat.parentId?.toString())
                : null;

              return (
                <tr key={cid}>
                  <td className="text-center text-zinc-400 font-bold">{cat.sortOrder}</td>
                  <td>
                    <Link
                      href={`/admin/categories/${cid}`}
                      className="admin-product-name"
                    >
                      {cat.name}
                    </Link>
                  </td>
                  <td className="text-zinc-400 font-mono text-xs">{cat.slug}</td>
                  <td className="text-zinc-400">{parent?.name ?? "—"}</td>
                  <td>
                    <span className={`badge ${cat.isActive ? "badge--green" : "badge--gray"}`}>
                      {cat.isActive ? "Hoạt động" : "Tắt"}
                    </span>
                  </td>
                  <td>
                    <div className="flex items-center justify-end gap-2">
                      <Link
                        href={`/admin/categories/${cid}`}
                        className="btn-icon"
                        title="Chỉnh sửa"
                      >
                        <Pencil size={14} />
                      </Link>
                      <button
                        type="button"
                        onClick={() => handleDelete(cid)}
                        className="btn-icon btn-icon--danger"
                        title="Xóa"
                        disabled={isDeleting}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={6} className="text-center py-12 text-zinc-400">
                  Không tìm thấy danh mục nào.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex justify-center items-center gap-2 mt-2">
          <button
            type="button"
            className="btn-secondary py-1 px-3 text-xs"
            disabled={page === 1}
            onClick={() => setPage((p) => p - 1)}
          >
            Trước
          </button>
          <span className="text-xs text-zinc-500">
            Trang {page} / {totalPages}
          </span>
          <button
            type="button"
            className="btn-secondary py-1 px-3 text-xs"
            disabled={page === totalPages}
            onClick={() => setPage((p) => p + 1)}
          >
            Sau
          </button>
        </div>
      )}
    </div>
  );
}
