"use client";

import { useActionState, useRef, useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  createCouponAction,
  updateCouponAction,
  deleteCouponAction,
  type CouponResult,
} from "@/app/actions/admin-coupons";
import { useToast } from "@/components/ui/toast-provider";

type Props = {
  mode: "create" | "edit";
  initialValues?: {
    id?: string;
    code?: string;
    name?: string;
    description?: string;
    type?: string;
    value?: string;
    minSubtotal?: string;
    maxDiscount?: string;
    usageLimit?: string;
    usageLimitPerUser?: string;
    startsAt?: string;
    endsAt?: string;
    isActive?: boolean;
  };
};

export function AdminCouponForm({ mode, initialValues }: Props) {
  const router = useRouter();
  const { success: toastSuccess, error: toastError } = useToast();
  const prevState = useRef<CouponResult | null>(null);

  const [state, formAction, isPending] = useActionState<CouponResult, FormData>(
    mode === "create" ? createCouponAction : updateCouponAction,
    null as unknown as CouponResult,
  );

  const [deleteResult, setDeleteResult] = useState<CouponResult | null>(null);
  const [isDeleting, startDeleteTransition] = useTransition();

  useEffect(() => {
    if (!state || state === prevState.current) return;
    prevState.current = state;

    if (state.ok) {
      toastSuccess(mode === "create" ? "Đã tạo mã giảm giá." : "Đã lưu thay đổi.");
      router.push("/admin/coupons");
    } else {
      toastError(state.message);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  useEffect(() => {
    if (!deleteResult) return;
    if (deleteResult.ok) {
      toastSuccess("Mã giảm giá đã được xóa.");
      router.push("/admin/coupons");
    } else {
      toastError(deleteResult.message);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deleteResult]);

  return (
    <div className="admin-product-form">
      <form action={formAction}>
        {mode === "edit" && initialValues?.id ? (
          <input type="hidden" name="couponId" value={initialValues.id} />
        ) : null}

        {/* Card 1: Thông tin cơ bản */}
        <div className="admin-form-card">
          <h2 className="admin-form-card__title">Thông tin mã</h2>

          <div className="form-field">
            <label htmlFor="cpn-code">Mã giảm giá <span className="text-red-500">*</span></label>
            <input
              type="text"
              id="cpn-code"
              name="code"
              className="form-input"
              defaultValue={initialValues?.code ?? ""}
              placeholder="SUMMER2026"
              maxLength={32}
              required
              pattern="[A-Za-z0-9_ -]+"
            />
            <p className="form-hint">Chỉ A-Z, 0-9, gạch dưới và gạch ngang.</p>
          </div>

          <div className="form-field">
            <label htmlFor="cpn-name">Tên mã</label>
            <input
              type="text"
              id="cpn-name"
              name="name"
              className="form-input"
              defaultValue={initialValues?.name ?? ""}
              placeholder="Giảm giá mùa hè"
            />
          </div>

          <div className="form-row form-row--2">
            <div className="form-field">
              <label htmlFor="cpn-type">Loại</label>
              <select
                id="cpn-type"
                name="type"
                className="form-input"
                defaultValue={initialValues?.type ?? "fixed"}
              >
                <option value="fixed">Giảm cố định (VND)</option>
                <option value="percent">Giảm theo phần trăm (%)</option>
              </select>
            </div>

            <div className="form-field">
              <label htmlFor="cpn-value">Giá trị <span className="text-red-500">*</span></label>
              <input
                type="number"
                id="cpn-value"
                name="value"
                className="form-input"
                defaultValue={initialValues?.value ?? ""}
                placeholder="VD: 50000 (VND) hoặc 10 (%)"
                min="1"
                required
              />
              <p className="form-hint">
                Giảm cố định: nhập số VND (50000 = 50.000đ). Giảm %: nhập số phần trăm (10 = 10%).
              </p>
            </div>
          </div>
        </div>

        {/* Card 2: Điều kiện */}
        <div className="admin-form-card">
          <h2 className="admin-form-card__title">Điều kiện</h2>

          <div className="form-row form-row--2">
            <div className="form-field">
              <label htmlFor="cpn-min">Đơn tối thiểu (VND)</label>
              <select id="cpn-min" name="minSubtotal" className="form-input" defaultValue={initialValues?.minSubtotal ?? ""}>
                <option value="">Không yêu cầu</option>
                <option value="100000">100.000đ</option>
                <option value="200000">200.000đ</option>
                <option value="300000">300.000đ</option>
                <option value="500000">500.000đ</option>
                <option value="700000">700.000đ</option>
                <option value="1000000">1.000.000đ</option>
                <option value="1500000">1.500.000đ</option>
                <option value="2000000">2.000.000đ</option>
                <option value="3000000">3.000.000đ</option>
                <option value="5000000">5.000.000đ</option>
              </select>
            </div>

            <div className="form-field">
              <label htmlFor="cpn-max">Giảm tối đa (VND)</label>
              <select id="cpn-max" name="maxDiscount" className="form-input" defaultValue={initialValues?.maxDiscount ?? ""}>
                <option value="">Không giới hạn</option>
                <option value="10000">10.000đ</option>
                <option value="20000">20.000đ</option>
                <option value="30000">30.000đ</option>
                <option value="50000">50.000đ</option>
                <option value="100000">100.000đ</option>
                <option value="150000">150.000đ</option>
                <option value="200000">200.000đ</option>
                <option value="300000">300.000đ</option>
                <option value="500000">500.000đ</option>
                <option value="1000000">1.000.000đ</option>
              </select>
            </div>
          </div>
        </div>

        {/* Card 3: Giới hạn */}
        <div className="admin-form-card">
          <h2 className="admin-form-card__title">Giới hạn sử dụng</h2>

          <div className="form-row form-row--2">
            <div className="form-field">
              <label htmlFor="cpn-limit">Tổng lượt sử dụng</label>
              <input
                type="number"
                id="cpn-limit"
                name="usageLimit"
                className="form-input"
                defaultValue={initialValues?.usageLimit ?? ""}
                placeholder="Không giới hạn"
                min="1"
              />
            </div>

            <div className="form-field">
              <label htmlFor="cpn-limit-user">Lượt sử dụng / người</label>
              <input
                type="number"
                id="cpn-limit-user"
                name="usageLimitPerUser"
                className="form-input"
                defaultValue={initialValues?.usageLimitPerUser ?? ""}
                placeholder="Không giới hạn"
                min="1"
              />
            </div>
          </div>
        </div>

        {/* Card 4: Thời hạn */}
        <div className="admin-form-card">
          <h2 className="admin-form-card__title">Thời hạn</h2>

          <div className="form-row form-row--2">
            <div className="form-field">
              <label htmlFor="cpn-start">Ngày bắt đầu</label>
              <input
                type="datetime-local"
                id="cpn-start"
                name="startsAt"
                className="form-input"
                defaultValue={initialValues?.startsAt ?? ""}
              />
            </div>

            <div className="form-field">
              <label htmlFor="cpn-end">Ngày kết thúc</label>
              <input
                type="datetime-local"
                id="cpn-end"
                name="endsAt"
                className="form-input"
                defaultValue={initialValues?.endsAt ?? ""}
              />
            </div>
          </div>
        </div>

        {/* Card 5: Mô tả & Trạng thái */}
        <div className="admin-form-card">
          <h2 className="admin-form-card__title">Mô tả & Trạng thái</h2>

          <div className="form-field">
            <label htmlFor="cpn-desc">Mô tả</label>
            <textarea
              id="cpn-desc"
              name="description"
              className="form-input"
              rows={2}
              defaultValue={initialValues?.description ?? ""}
              placeholder="Chi tiết về mã giảm giá (hiển thị cho khách)"
            />
          </div>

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
      </form>

      {/* Actions */}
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
          {isPending ? "Đang lưu…" : mode === "create" ? "Tạo mã giảm giá" : "Lưu thay đổi"}
        </button>
        <button
          type="button"
          className="btn-secondary"
          onClick={() => router.push("/admin/coupons")}
        >
          Hủy
        </button>
        {mode === "edit" && initialValues?.id && (
          <button
            type="button"
            className="btn-danger"
            disabled={isDeleting}
            onClick={() => {
              if (!window.confirm("Xóa vĩnh viễn mã giảm giá này?")) return;
              const fd = new FormData();
              fd.append("couponId", initialValues.id!);
              startDeleteTransition(async () => {
                const result = await deleteCouponAction(null, fd);
                setDeleteResult(result);
              });
            }}
          >
            {isDeleting ? "Đang xóa…" : "Xóa mã giảm giá"}
          </button>
        )}
      </div>
    </div>
  );
}
