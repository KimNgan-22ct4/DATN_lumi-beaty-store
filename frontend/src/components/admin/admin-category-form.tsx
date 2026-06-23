"use client";

import { useActionState, useRef, useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  createCategoryAction,
  updateCategoryAction,
  deleteCategoryAction,
  type AdminCategoryResult,
} from "@/app/actions/admin-products";
import { useToast } from "@/components/ui/toast-provider";

type Category = { id: bigint; name: string; slug: string; description: string | null; parentId: bigint | null; sortOrder: number; isActive: boolean };

type Props = {
  category?: Category;
  categories: Category[];
};

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[àáảãạâăẩẫẩằắặẳẵ]/g, "a")
    .replace(/[èéẻẽẹêềếểễệ]/g, "e")
    .replace(/[ìíỉĩị]/g, "i")
    .replace(/[òóỏõọôồốổỗộơờớởỡợ]/g, "o")
    .replace(/[ùúủũụưứứừửữự]/g, "u")
    .replace(/[ỳýỷỹỵ]/g, "y")
    .replace(/đ/g, "d")
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .slice(0, 80);
}

export function AdminCategoryForm({ category, categories }: Props) {
  const router = useRouter();
  const { success: toastSuccess, error: toastError } = useToast();
  const prevState = useRef<AdminCategoryResult | null>(null);
  const isEdit = Boolean(category);

  const [state, formAction, isPending] = useActionState<
    AdminCategoryResult,
    FormData
  >(isEdit ? updateCategoryAction : createCategoryAction, null as unknown as AdminCategoryResult);

  const [deleteResult, setDeleteResult] = useState<AdminCategoryResult | null>(null);
  const [isDeleting, startDeleteTransition] = useTransition();

  useEffect(() => {
    if (!state || state === prevState.current) return;
    prevState.current = state;
    if (state.ok) {
      toastSuccess(isEdit ? "Danh mục đã được cập nhật." : "Danh mục đã được tạo.");
      router.push("/admin/categories");
    } else {
      toastError(state.message);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  useEffect(() => {
    if (!deleteResult || deleteResult === prevState.current) return;
    prevState.current = deleteResult;
    if (deleteResult.ok) {
      toastSuccess("Danh mục đã được xóa.");
      router.push("/admin/categories");
    } else {
      toastError(deleteResult.message);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deleteResult]);

  // Exclude self from parent options
  const parentOptions = categories.filter((c) => !isEdit || c.id.toString() !== category?.id.toString());

  return (
    <div className="admin-product-form">
      <form action={formAction}>
        {category && (
          <input type="hidden" name="categoryId" value={category.id.toString()} />
        )}

        <div className="admin-form-card">
          <h2 className="admin-form-card__title">Thông tin danh mục</h2>

          <div className="form-field">
            <label htmlFor="cat-name">Tên danh mục *</label>
            <input
              type="text"
              id="cat-name"
              name="name"
              className="form-input"
              defaultValue={category?.name ?? ""}
              required
            />
          </div>

          <div className="form-field">
            <label htmlFor="cat-slug">Slug *</label>
            <div className="input-slug-wrap">
              <input
                type="text"
                id="cat-slug"
                name="slug"
                className="form-input"
                defaultValue={category?.slug ?? ""}
                required
                pattern="[a-z0-9-]+"
              />
              <button
                type="button"
                className="btn-secondary"
                style={{ flexShrink: 0, fontSize: "0.78rem", padding: "0.5rem 0.75rem" }}
                onClick={() => {
                  const name = (document.getElementById("cat-name") as HTMLInputElement)?.value ?? "";
                  const slugField = document.getElementById("cat-slug") as HTMLInputElement;
                  if (slugField && name) slugField.value = slugify(name);
                }}
              >
                Tạo slug
              </button>
            </div>
          </div>

          <div className="form-field">
            <label htmlFor="cat-description">Mô tả</label>
            <textarea
              id="cat-description"
              name="description"
              className="form-input"
              rows={3}
              defaultValue={category?.description ?? ""}
              placeholder="Mô tả danh mục (tùy chọn)"
            />
          </div>

          <div className="form-row">
            <div className="form-field">
              <label htmlFor="cat-parent">Danh mục cha</label>
              <select
                id="cat-parent"
                name="parentId"
                className="form-input"
                defaultValue={category?.parentId?.toString() ?? ""}
              >
                <option value="">— Không có (danh mục gốc) —</option>
                {parentOptions.map((cat) => (
                  <option key={cat.id.toString()} value={cat.id.toString()}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="form-field">
              <label htmlFor="cat-sort">Thứ tự sắp xếp</label>
              <input
                type="number"
                id="cat-sort"
                name="sortOrder"
                className="form-input"
                min="0"
                defaultValue={category?.sortOrder ?? 0}
                placeholder="0"
              />
            </div>
          </div>

          <div className="form-field">
            <label>
              <input
                type="checkbox"
                name="isActive"
                value="1"
                defaultChecked={category?.isActive ?? true}
                style={{ marginRight: "0.4rem" }}
              />
              Đang hoạt động
            </label>
          </div>
        </div>

        <div className="admin-form-actions">
          <button type="submit" className="btn-primary" disabled={isPending}>
            {isPending ? "Đang lưu…" : isEdit ? "Lưu thay đổi" : "Tạo danh mục"}
          </button>
          <button
            type="button"
            className="btn-secondary"
            onClick={() => router.push("/admin/categories")}
          >
            Hủy
          </button>

          {isEdit && category && (
            <div className="admin-form-delete">
                <button
                  type="button"
                  className="btn-danger"
                  disabled={isDeleting}
                  onClick={() => {
                    if (!window.confirm("Xóa vĩnh viễn danh mục này?")) return;
                    const fd = new FormData();
                    fd.append("categoryId", category.id.toString());
                    startDeleteTransition(async () => {
                      const result = await deleteCategoryAction(null, fd);
                      setDeleteResult(result);
                    });
                  }}
                >
                  {isDeleting ? "Đang xóa…" : "Xóa danh mục"}
                </button>
            </div>
          )}
        </div>
      </form>
    </div>
  );
}
