"use client";

import { useState } from "react";
import { useActionState } from "react";
import { Plus, Trash2, ChevronDown, ChevronUp, X } from "lucide-react";
import {
  createVariantAction,
  updateVariantAction,
  deleteVariantAction,
  type VariantResult,
} from "@/app/actions/admin-products";
import { useToast } from "@/components/ui/toast-provider";
import { formatCurrency } from "@/lib/utils";

type ProductVariant = {
  id: bigint;
  title: string | null;
  sku: string | null;
  price: bigint;
  compareAtPrice: bigint | null;
  stockQuantity: number | null;
  stockStatus: string;
  isDefault: boolean;
  isActive: boolean;
  optionValues: Record<string, string> | null;
};

type Props = {
  productId: bigint;
  variants: ProductVariant[];
};

const STOCK_STATUS_LABELS: Record<string, string> = {
  instock: "Còn hàng",
  outofstock: "Hết hàng",
  onbackorder: "Backorder",
};

function VariantRow({
  variant,
  productId,
  onDelete,
  isNew = false,
}: {
  variant?: ProductVariant;
  productId?: bigint;
  onDelete?: () => void;
  isNew?: boolean;
}) {
  const { success: toastSuccess, error: toastError } = useToast();
  const [expanded, setExpanded] = useState(isNew);

  const [state, formAction, isPending] = useActionState<
    VariantResult,
    FormData
  >(isNew ? createVariantAction : updateVariantAction, null as unknown as VariantResult);

  const [deleteState, deleteAction, _isDeleting] = useActionState<
    VariantResult,
    FormData
  >(deleteVariantAction, null as unknown as VariantResult);

  if (state?.ok) {
    toastSuccess(isNew ? "Biến thể đã được tạo." : "Biến thể đã được cập nhật.");
    if (isNew) setExpanded(false);
  }
  if (state && !state.ok) {
    toastError(state.message);
  }
  if (deleteState?.ok) {
    toastSuccess("Biến thể đã được xóa.");
  }
  if (deleteState && !deleteState.ok) {
    toastError(deleteState.message);
  }

  const displayName = variant?.title
    ?? (variant?.optionValues && Object.keys(variant.optionValues).length > 0
      ? Object.values(variant.optionValues).join(" / ")
      : null)
    ?? (isNew ? "Biến thể mới" : "—");

  return (
    <div className="variant-row">
      <div className="variant-row__header">
        <div className="variant-row__info">
          <span className="variant-row__name">{displayName}</span>
          {variant?.sku && (
            <span className="variant-row__sku">SKU: {variant.sku}</span>
          )}
        </div>
        <div className="variant-row__meta">
          <span className="variant-row__price">
            {formatCurrency(variant?.price ?? 0n)}
          </span>
          {variant?.stockQuantity != null ? (
            <span className="variant-row__stock">
              Kho: {variant.stockQuantity}
            </span>
          ) : (
            <span className="variant-row__stock variant-row__stock--untracked">
              Không theo dõi
            </span>
          )}
          <span className={`badge ${variant?.stockStatus === "outofstock" ? "badge--red" : "badge--green"}`}>
            {STOCK_STATUS_LABELS[variant?.stockStatus ?? "instock"] ?? variant?.stockStatus}
          </span>
          {variant?.isDefault && (
            <span className="badge badge--blue">Mặc định</span>
          )}
        </div>
        <div className="variant-row__actions">
          <button
            type="button"
            className="btn-icon"
            onClick={() => setExpanded((v) => !v)}
            aria-label={expanded ? "Thu gọn" : "Mở rộng"}
          >
            {expanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
          </button>
          {onDelete && (
            <form action={deleteAction}>
              <input type="hidden" name="variantId" value={variant!.id.toString()} />
              <button
                type="submit"
                className="btn-icon btn-icon--danger"
                aria-label="Xóa biến thể"
              >
                <Trash2 size={14} />
              </button>
            </form>
          )}
        </div>
      </div>

      {expanded && (
        <form action={formAction} className="variant-row__form">
          {variant && (
            <input type="hidden" name="variantId" value={variant.id.toString()} />
          )}
          {!isNew && variant && productId && (
            <input type="hidden" name="productId" value={productId.toString()} />
          )}

          <div className="variant-form-grid">
            <div className="form-field">
              <label>Tên biến thể (VD: &quot;Đen / 42&quot;)</label>
              <input
                type="text"
                name="title"
                className="form-input"
                defaultValue={variant?.title ?? ""}
                placeholder="Đen / 42"
              />
            </div>
            <div className="form-field">
              <label>SKU</label>
              <input
                type="text"
                name="sku"
                className="form-input"
                defaultValue={variant?.sku ?? ""}
                placeholder="NK-AIR-90-BLK-42"
              />
            </div>
            <div className="form-field">
              <label>Giá (VND) *</label>
              <input
                type="number"
                name="price"
                className="form-input"
                min="0"
                step="1000"
                defaultValue={variant ? Number(variant.price) : ""}
                placeholder="2500000"
                required
              />
            </div>
            <div className="form-field">
              <label>Giá so sánh</label>
              <input
                type="number"
                name="compareAtPrice"
                className="form-input"
                min="0"
                step="1000"
                defaultValue={variant?.compareAtPrice ? Number(variant.compareAtPrice) : ""}
                placeholder="3000000"
              />
            </div>
            <div className="form-field">
              <label>Số lượng tồn kho</label>
              <input
                type="number"
                name="stockQuantity"
                className="form-input"
                min="0"
                defaultValue={
                  variant?.stockQuantity != null ? variant.stockQuantity : ""
                }
                placeholder="Để trống = không theo dõi"
              />
            </div>
            <div className="form-field">
              <label>Trạng thái kho</label>
              <select
                name="stockStatus"
                className="form-input"
                defaultValue={variant?.stockStatus ?? "instock"}
              >
                <option value="instock">Còn hàng</option>
                <option value="outofstock">Hết hàng</option>
                <option value="onbackorder">Backorder</option>
              </select>
            </div>
            <div className="form-field form-field--check">
              <label>
                <input
                  type="checkbox"
                  name="isDefault"
                  value="1"
                  defaultChecked={variant?.isDefault ?? false}
                />
                Biến thể mặc định
              </label>
            </div>
            {!isNew && (
              <div className="form-field form-field--check">
                <label>
                  <input
                    type="checkbox"
                    name="isActive"
                    value="1"
                    defaultChecked={variant?.isActive ?? true}
                  />
                  Đang hoạt động
                </label>
              </div>
            )}
            {isNew && (
              <input type="hidden" name="productId" value={productId?.toString() ?? ""} />
            )}
          </div>

          <div className="variant-row__form-actions">
            <button type="submit" className="btn-primary" disabled={isPending}>
              {isPending ? "Đang lưu…" : isNew ? "Tạo biến thể" : "Lưu biến thể"}
            </button>
            <button
              type="button"
              className="btn-secondary"
              onClick={() => setExpanded(false)}
            >
              Đóng
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

export function AdminVariantManager({ productId, variants }: Props) {
  const [showNew, setShowNew] = useState(false);
  // Placeholder for the "new variant" row when expanded
  const [newVariant] = useState<{ productId: bigint } | undefined>(
    showNew ? { productId } : undefined,
  );

  return (
    <div className="admin-variant-manager">
      <div className="admin-variant-manager__header">
        <h2 className="admin-variant-manager__title">
          Biến thể ({variants.length})
        </h2>
        <button
          type="button"
          className="btn-secondary"
          onClick={() => setShowNew((v) => !v)}
        >
          {showNew ? (
            <>
              <X size={14} /> Đóng
            </>
          ) : (
            <>
              <Plus size={14} /> Thêm biến thể
            </>
          )}
        </button>
      </div>

      <div className="variant-list">
        {variants.map((v) => (
          <VariantRow
            key={v.id.toString()}
            variant={v}
            onDelete={() => {}}
          />
        ))}

        {showNew && newVariant && (
          <VariantRow
            variant={undefined}
            productId={newVariant.productId}
            isNew
          />
        )}

        {variants.length === 0 && !showNew && (
          <div className="variant-list__empty">
            Chưa có biến thể nào.
            <button
              type="button"
              className="btn-secondary"
              onClick={() => setShowNew(true)}
            >
              <Plus size={14} /> Thêm biến thể đầu tiên
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
