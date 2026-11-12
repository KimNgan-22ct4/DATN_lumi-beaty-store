"use client";

import { useActionState, useRef, useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  createProductAction,
  updateProductAction,
  deleteProductAction,
  type AdminProductResult,
} from "@/app/actions/admin-products";
import { AdminColorSize } from "@/components/admin/admin-color-size";
import { AdminProductImages } from "@/components/admin/admin-product-images";
import { useToast } from "@/components/ui/toast-provider";

type Category = { id: bigint; name: string; parentId: bigint | null };

type ProductVariant = {
  id: bigint;
  title: string | null;
  sku: string | null;
  price: bigint;
  stockQuantity: number | null;
  stockStatus: string;
  isDefault: boolean;
  isActive: boolean;
};

type ProductImage = {
  id: bigint;
  path: string;
  alt: string | null;
  isPrimary: boolean;
  sortOrder: number;
};

type Product = {
  id: bigint;
  name: string;
  slug: string;
  sku: string | null;
  type: string;
  status: string;
  excerpt: string | null;
  description: string | null;
  priceMin: bigint | null;
  priceMax: bigint | null;
  compareAtPriceMin: bigint | null;
  compareAtPriceMax: bigint | null;
  stockStatus: string;
  trackInventory: boolean;
  isFeatured: boolean;
  isActive: boolean;
  meta: unknown;
  primaryCategory: { id: bigint } | null;
  images: ProductImage[];
  variants: ProductVariant[];
};

type Props = {
  product?: Product;
  categories: Category[];
  selectedCategoryId?: string;
  colors?: string[];
  sizes?: string[];
  brand?: string;
};

const ALL_BRANDS = [
  "3CE", "AHC", "Avene", "Bbia", "Belif", "Bioderma", "Carslan", "CeraVe", "Chanel",
  "Clio", "Cocoon", "Colorkey", "d'Alba", "Dior", "Embryolisse", "Florasis",
  "Focallure", "Forencos", "Funny Elves", "Garnier", "GoodnDoc", "Hada Labo",
  "Innisfree", "Into You", "Ipek", "Judydoll", "Klairs", "L'Oreal", "La Roche-Posay",
  "Laneige", "Maybelline", "Mistine", "NARS", "Neutrogena", "Olay", "Out Of Office",
  "Perfect Diary", "Peripera", "Romand", "Silcot", "Silkygirl", "Simple",
  "Skin1004", "Some By Mi", "TFIT", "The Ordinary", "The Saem", "Torriden",
  "Veecci", "Vichy", "YSL"
].sort();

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

/** Chuyển 2000000 → "2.000.000" */
function formatVnd(raw: string): string {
  const num = parseInt(raw.replace(/\D/g, ""), 10);
  if (isNaN(num) || num === 0) return "";
  return num.toLocaleString("vi-VN");
}

export function AdminProductForm({ product, categories, selectedCategoryId = "", colors = [], sizes = [], brand = "" }: Props) {
  const router = useRouter();
  const { success: toastSuccess, error: toastError } = useToast();
  const prevState = useRef<AdminProductResult | null>(null);
  const [isDeleting, startDeleteTransition] = useTransition();
  const [deleteResult, setDeleteResult] = useState<AdminProductResult | null>(null);
  const [createdProductId, setCreatedProductId] = useState<bigint | null>(() => {
    if (product?.id) return product.id;
    if (typeof window !== "undefined") {
      const stored = sessionStorage.getItem("newProductId");
      if (stored) { sessionStorage.removeItem("newProductId"); return BigInt(stored); }
    }
    return null;
  });

  const [productColors, setProductColors] = useState<string[]>(colors);
  const [productSizes, setProductSizes] = useState<string[]>(sizes);
  const productMeta = (product?.meta ?? {}) as Record<string, unknown>;

  const isEdit = Boolean(product);
  const [state, formAction, isPending] = useActionState<
    AdminProductResult,
    FormData
  >(isEdit ? updateProductAction : createProductAction, null as unknown as AdminProductResult);

  useEffect(() => {
    if (!state || state === prevState.current) return;
    prevState.current = state;

    if (state.ok) {
      toastSuccess(isEdit ? "Đã lưu thay đổi." : "Sản phẩm đã được tạo.");
      setCreatedProductId(state.productId);
      if (!isEdit && state.productId) {
        sessionStorage.setItem("newProductId", String(state.productId));
        router.push(`/admin/products/${state.productId}`);
      } else if (isEdit) {
        setTimeout(() => router.push("/admin/products"), 1200);
      }
    } else {
      toastError(state.message);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  useEffect(() => {
    if (!deleteResult) return;
    if (deleteResult.ok) {
      toastSuccess("Sản phẩm đã được xóa.");
      router.push("/admin/products");
    } else {
      toastError(deleteResult.message);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deleteResult]);

  return (
    <div className="admin-product-form">
      <form action={formAction}>
        {product && (
          <input type="hidden" name="productId" value={product.id.toString()} />
        )}
        <input type="hidden" name="meta_colors" value={JSON.stringify(productColors)} />
        <input type="hidden" name="meta_sizes" value={JSON.stringify(productSizes)} />

        {/* Card 1: Thông tin cơ bản */}
        <div className="admin-form-card">
          <h2 className="admin-form-card__title">Thông tin sản phẩm</h2>

          <div className="form-field">
            <label htmlFor="name">Tên sản phẩm *</label>
            <input
              type="text"
              id="name"
              name="name"
              className="form-input"
              defaultValue={product?.name ?? ""}
              required
              placeholder="Ví dụ: Laneige Water Sleeping Mask"
            />
          </div>

          <div className="form-field">
            <label htmlFor="slug">Slug *</label>
            <div className="input-slug-wrap">
              <input
                type="text"
                id="slug"
                name="slug"
                className="form-input"
                defaultValue={product?.slug ?? ""}
                required
                pattern="[a-z0-9-]+"
              />
              <button
                type="button"
                className="btn-secondary"
                style={{ flexShrink: 0, fontSize: "0.78rem", padding: "0.5rem 0.75rem" }}
                onClick={() => {
                  const name = (document.getElementById("name") as HTMLInputElement)?.value ?? "";
                  const slugField = document.getElementById("slug") as HTMLInputElement;
                  if (slugField && name) slugField.value = slugify(name);
                }}
              >
                Tạo slug
              </button>
            </div>
          </div>

          <div className="form-field">
            <label htmlFor="primaryCategoryId">Danh mục</label>
            <select
              id="primaryCategoryId"
              name="primaryCategoryId"
              className="form-input"
              defaultValue={selectedCategoryId}
            >
              <option value="">— Chọn danh mục —</option>
              {categories.map((cat) => (
                <option key={cat.id.toString()} value={cat.id.toString()}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>

          <div className="form-field">
            <label htmlFor="brand">Thương hiệu</label>
            <input
              type="text"
              id="brand"
              name="brand"
              className="form-input"
              defaultValue={brand}
              list="brands-list"
              placeholder="Nhập hoặc chọn thương hiệu..."
            />
            <datalist id="brands-list">
              {ALL_BRANDS.map((br) => (
                <option key={br} value={br} />
              ))}
            </datalist>
          </div>

          <div className="form-field">
            <label htmlFor="excerpt">Mô tả ngắn</label>
            <textarea
              id="excerpt"
              name="excerpt"
              className="form-input"
              rows={2}
              defaultValue={product?.excerpt ?? ""}
              placeholder="Mô tả ngắn hiển thị trong danh sách sản phẩm"
            />
          </div>
        </div>

        <div className="admin-form-card">
          <h2 className="admin-form-card__title">Nội dung chi tiết sản phẩm</h2>

          <div className="form-field">
            <label htmlFor="description">Mô tả chi tiết</label>
            <textarea
              id="description"
              name="description"
              className="form-input"
              rows={6}
              defaultValue={product?.description ?? ""}
              placeholder="Mô tả công dụng, cảm giác sử dụng, điểm nổi bật, cam kết chính hãng..."
            />
          </div>

          <div className="form-row form-row--2">
            <div className="form-field">
              <label htmlFor="meta_volume">Dung tích / Khối lượng</label>
              <input
                id="meta_volume"
                name="meta_volume"
                className="form-input"
                defaultValue={typeof productMeta.volume === "string" ? productMeta.volume : ""}
                placeholder="Ví dụ: 4.5g, 30ml, 150ml"
              />
            </div>
            <div className="form-field">
              <label htmlFor="meta_skinType">Loại da phù hợp</label>
              <input
                id="meta_skinType"
                name="meta_skinType"
                className="form-input"
                defaultValue={typeof productMeta.skinType === "string" ? productMeta.skinType : ""}
                placeholder="Ví dụ: Mọi loại da, da dầu, da nhạy cảm"
              />
            </div>
          </div>

          <div className="form-row form-row--2">
            <div className="form-field">
              <label htmlFor="meta_origin">Xuất xứ</label>
              <input
                id="meta_origin"
                name="meta_origin"
                className="form-input"
                defaultValue={typeof productMeta.origin === "string" ? productMeta.origin : ""}
                placeholder="Ví dụ: Hàn Quốc, Mỹ, Nhật Bản"
              />
            </div>
            <div className="form-field">
              <label htmlFor="meta_benefits">Công dụng</label>
              <input
                id="meta_benefits"
                name="meta_benefits"
                className="form-input"
                defaultValue={typeof productMeta.benefits === "string" ? productMeta.benefits : ""}
                placeholder="Ví dụ: Làm đều màu, cấp ẩm, kiềm dầu"
              />
            </div>
          </div>

          <div className="form-field">
            <label htmlFor="meta_ingredients">Thành phần nổi bật</label>
            <textarea
              id="meta_ingredients"
              name="meta_ingredients"
              className="form-input"
              rows={3}
              defaultValue={typeof productMeta.ingredients === "string" ? productMeta.ingredients : ""}
              placeholder="Liệt kê thành phần chính hoặc chất liệu màu/hương nổi bật."
            />
          </div>

          <div className="form-field">
            <label htmlFor="meta_howToUse">Hướng dẫn sử dụng</label>
            <textarea
              id="meta_howToUse"
              name="meta_howToUse"
              className="form-input"
              rows={3}
              defaultValue={typeof productMeta.howToUse === "string" ? productMeta.howToUse : ""}
              placeholder="Hướng dẫn dùng đúng cách, tần suất, lưu ý bảo quản."
            />
          </div>
        </div>

        {/* Card 2: Giá */}
        <div className="admin-form-card">
          <h2 className="admin-form-card__title">Giá bán & Kho hàng</h2>

          <div className="form-row form-row--2">
            {/* Giá khuyến mại */}
            <div className="form-field form-field-price">
              <label htmlFor="priceMinDisplay">Giá khuyến mại *</label>
              {/* Hidden input gửi số thuần lên server */}
              <input
                type="hidden"
                name="priceMin"
                defaultValue={
                  product?.priceMin
                    ? Number(product.priceMin)
                    : ""
                }
              />
              {/* Visible input hiển thị format VND */}
              <input
                type="text"
                id="priceMinDisplay"
                className="form-input"
                defaultValue={
                  product?.priceMin
                    ? Number(product.priceMin).toLocaleString("vi-VN")
                    : ""
                }
                placeholder="2.000.000"
                required
                inputMode="numeric"
                onChange={(e) => {
                  const raw = e.target.value.replace(/[^\d]/g, "");
                  const hidden = document.querySelector(
                    "input[name=priceMin]",
                  ) as HTMLInputElement;
                  if (hidden) hidden.value = raw;
                  e.target.value = formatVnd(raw) || raw;
                }}
                onBlur={(e) => {
                  e.target.value = formatVnd(e.target.value);
                }}
              />
              <span className="form-field-price__suffix">VNĐ</span>
            </div>

            {/* Giá gốc */}
            <div className="form-field form-field-price">
              <label htmlFor="compareAtDisplay">Giá gốc</label>
              {/* Hidden input gửi số thuần lên server */}
              <input
                type="hidden"
                name="compareAtPriceMin"
                defaultValue={
                  product?.compareAtPriceMin
                    ? Number(product.compareAtPriceMin)
                    : ""
                }
              />
              {/* Visible input hiển thị format VND */}
              <input
                type="text"
                id="compareAtDisplay"
                className="form-input"
                defaultValue={
                  product?.compareAtPriceMin
                    ? Number(product.compareAtPriceMin).toLocaleString("vi-VN")
                    : ""
                }
                placeholder="2.500.000"
                inputMode="numeric"
                onChange={(e) => {
                  const raw = e.target.value.replace(/[^\d]/g, "");
                  const hidden = document.querySelector(
                    "input[name=compareAtPriceMin]",
                  ) as HTMLInputElement;
                  if (hidden) hidden.value = raw;
                  e.target.value = formatVnd(raw) || raw;
                }}
                onBlur={(e) => {
                  e.target.value = formatVnd(e.target.value);
                }}
              />
              <span className="form-field-price__suffix">VNĐ</span>
            </div>
          </div>

          <div className="form-row form-row--2">
            <div className="form-field">
              <label htmlFor="stockStatus">Trạng thái kho</label>
              <select
                id="stockStatus"
                name="stockStatus"
                className="form-input"
                defaultValue={product?.stockStatus ?? "instock"}
              >
                <option value="instock">Còn hàng</option>
                <option value="outofstock">Hết hàng</option>
                <option value="onbackorder">Đặt trước</option>
              </select>
            </div>
            <div className="form-field">
              <label htmlFor="stockQuantity">Số lượng trong kho</label>
              <input
                type="number"
                id="stockQuantity"
                name="stockQuantity"
                className="form-input"
                min="0"
                defaultValue={product?.variants?.find((v) => v.isDefault)?.stockQuantity ?? ""}
                placeholder="Để trống = không theo dõi"
              />
            </div>
          </div>
        </div>

        {/* Card 3: Trạng thái */}
        <div className="admin-form-card">
          <h2 className="admin-form-card__title">Trạng thái</h2>

          <div className="form-field">
            <label htmlFor="status">Xuất bản</label>
            <select
              id="status"
              name="status"
              className="form-input"
              defaultValue={product?.status ?? "draft"}
            >
              <option value="draft">Nháp — không hiển thị</option>
              <option value="published">Xuất bản — hiển thị ngay</option>
            </select>
          </div>
        </div>

        {/* Card 4: Màu sắc & Kích cỡ */}
        <AdminColorSize
          colors={productColors}
          sizes={productSizes}
          onChange={(colors, sizes) => {
            setProductColors(colors);
            setProductSizes(sizes);
          }}
        />
      </form>

      {/* Upload images — shown when we have a productId (edit or after create) */}
      {createdProductId !== null && (
        <AdminProductImages
          productId={createdProductId}
          images={product?.images ?? []}
        />
      )}

      {/* Actions — bên ngoài form, xếp ngang ở cuối trang */}
      <div className="admin-form-actions admin-form-actions--bottom">
        <button
          type="button"
          className="btn-primary"
          disabled={isPending}
          onClick={() => {
            const form = document.querySelector(".admin-product-form form") as HTMLFormElement;
            if (form) form.requestSubmit();
          }}
        >
          {isPending ? "Đang lưu…" : isEdit ? "Lưu thay đổi" : "Tạo sản phẩm"}
        </button>
        <button
          type="button"
          className="btn-secondary"
          onClick={() => router.push("/admin/products")}
        >
          Hủy
        </button>
        {isEdit && product && (
          <button
            type="button"
            className="btn-danger-outline"
            disabled={isDeleting}
            onClick={() => {
              if (window.confirm("Xóa vĩnh viễn sản phẩm này?")) {
                const fd = new FormData();
                fd.append("productId", product.id.toString());
                startDeleteTransition(async () => {
                  const result = await deleteProductAction(null, fd);
                  setDeleteResult(result);
                });
              }
            }}
          >
            {isDeleting ? "Đang xóa…" : "Xóa sản phẩm"}
          </button>
        )}
      </div>
    </div>
  );
}
