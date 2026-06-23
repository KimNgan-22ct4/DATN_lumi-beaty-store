"use client";

import { useActionState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createBannerAction, updateBannerAction, deleteBannerAction, type BannerResult } from "@/app/actions/admin-banners";
import { useToast } from "@/components/ui/toast-provider";

type Props = {
  mode: "create" | "edit";
  initialValues?: {
    id?: string;
    title?: string;
    subtitle?: string;
    image?: string;
    link?: string;
    ctaText?: string;
    location?: string;
    sortOrder?: string;
    startsAt?: string;
    endsAt?: string;
    isActive?: boolean;
  };
};

export function AdminBannerForm({ mode, initialValues }: Props) {
  const router = useRouter();
  const { success, error } = useToast();
  const prevState = useRef<BannerResult | null>(null);

  const [state, formAction, isPending] = useActionState<BannerResult, FormData>(
    mode === "create" ? createBannerAction : updateBannerAction,
    null as unknown as BannerResult,
  );

  function handleResult(result: BannerResult) {
    if (!result || result === prevState.current) return;
    prevState.current = result;
    if (result.ok) {
      success(result.message ?? (mode === "create" ? "Đã tạo banner." : "Đã cập nhật."));
      if (mode === "create") {
        router.push("/admin/banners");
        router.refresh();
      } else {
        router.refresh();
      }
    } else {
      error(result.message);
    }
  }

  useEffect(() => {
    if (state) handleResult(state);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  return (
    <form action={formAction} className="admin-form">
      {mode === "edit" && initialValues?.id ? (
        <input type="hidden" name="bannerId" value={initialValues.id} />
      ) : null}

      <div className="admin-form-grid">
        {/* Image URL */}
        <div className="form-field col-span-full">
          <label htmlFor="bnr-image" className="admin-label">
            Ảnh Banner (URL) <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            id="bnr-image"
            name="image"
            className="form-input"
            defaultValue={initialValues?.image ?? ""}
            placeholder="https://images.unsplash.com/..."
            required
          />
          <p className="admin-hint">Dán URL ảnh banner. Kích thước khuyến nghị: 1920×800px.</p>
        </div>

        {/* Title */}
        <div className="form-field">
          <label htmlFor="bnr-title" className="admin-label">Tiêu đề</label>
          <input
            type="text"
            id="bnr-title"
            name="title"
            className="form-input"
            defaultValue={initialValues?.title ?? ""}
            placeholder="Summer Collection 2026"
          />
        </div>

        {/* Subtitle */}
        <div className="form-field">
          <label htmlFor="bnr-subtitle" className="admin-label">Phụ đề</label>
          <input
            type="text"
            id="bnr-subtitle"
            name="subtitle"
            className="form-input"
            defaultValue={initialValues?.subtitle ?? ""}
            placeholder="Khám phá bộ sưu tập mới"
          />
        </div>

        {/* Link */}
        <div className="form-field">
          <label htmlFor="bnr-link" className="admin-label">Liên kết</label>
          <input
            type="text"
            id="bnr-link"
            name="link"
            className="form-input"
            defaultValue={initialValues?.link ?? ""}
            placeholder="/shop hoặc /product/slug"
          />
        </div>

        {/* CTA Text */}
        <div className="form-field">
          <label htmlFor="bnr-cta" className="admin-label">Nút bấm</label>
          <input
            type="text"
            id="bnr-cta"
            name="ctaText"
            className="form-input"
            defaultValue={initialValues?.ctaText ?? ""}
            placeholder="Mua ngay"
            maxLength={60}
          />
        </div>

        {/* Location */}
        <div className="form-field">
          <label htmlFor="bnr-location" className="admin-label">Vị trí</label>
          <select
            id="bnr-location"
            name="location"
            className="form-input"
            defaultValue={initialValues?.location ?? "hero"}
          >
            <option value="hero">Hero (Banner lớn trên trang chủ)</option>
            <option value="promo">Khuyến mãi</option>
            <option value="banner_a">Banner A (dưới hero)</option>
            <option value="banner_b">Banner B (cuối trang)</option>
          </select>
        </div>

        {/* Sort order */}
        <div className="form-field">
          <label htmlFor="bnr-sort" className="admin-label">Thứ tự</label>
          <input
            type="number"
            id="bnr-sort"
            name="sortOrder"
            className="form-input"
            defaultValue={initialValues?.sortOrder ?? "0"}
            min="0"
          />
          <p className="admin-hint">Số nhỏ hơn hiển thị trước.</p>
        </div>

        {/* Start */}
        <div className="form-field">
          <label htmlFor="bnr-start" className="admin-label">Bắt đầu</label>
          <input
            type="datetime-local"
            id="bnr-start"
            name="startsAt"
            className="form-input"
            defaultValue={initialValues?.startsAt ?? ""}
          />
        </div>

        {/* End */}
        <div className="form-field">
          <label htmlFor="bnr-end" className="admin-label">Kết thúc</label>
          <input
            type="datetime-local"
            id="bnr-end"
            name="endsAt"
            className="form-input"
            defaultValue={initialValues?.endsAt ?? ""}
          />
        </div>

        {/* Active */}
        <div className="form-field">
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              name="isActive"
              value="1"
              defaultChecked={initialValues?.isActive ?? true}
            />
            <span className="admin-label mb-0">Kích hoạt</span>
          </label>
        </div>
      </div>

      <div className="admin-form-actions">
        <button type="submit" className="btn-primary" disabled={isPending}>
          {isPending ? "Đang lưu…" : mode === "create" ? "Tạo banner" : "Lưu thay đổi"}
        </button>
        <Link href="/admin/banners" className="btn-secondary">Hủy</Link>
      </div>
    </form>
  );
}

export function AdminBannerDeleteForm({ bannerId }: { bannerId: string }) {
  const router = useRouter();
  const { success, error } = useToast();
  const prevState = useRef<BannerResult | null>(null);

  const [state, formAction, isPending] = useActionState<BannerResult, FormData>(
    deleteBannerAction,
    null as unknown as BannerResult,
  );

  function handleResult(result: BannerResult) {
    if (!result || result === prevState.current) return;
    prevState.current = result;
    if (result.ok) {
      success("Banner đã được xóa.");
      router.push("/admin/banners");
      router.refresh();
    } else {
      error(result.message);
    }
  }

  useEffect(() => {
    if (state) handleResult(state);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  return (
    <form action={formAction}>
      <input type="hidden" name="bannerId" value={bannerId} />
      <button
        type="submit"
        className="btn-danger"
        disabled={isPending}
        onClick={(e) => {
          if (!confirm("Xóa banner này?")) e.preventDefault();
        }}
      >
        {isPending ? "Đang xóa…" : "Xóa banner"}
      </button>
    </form>
  );
}
