import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { AdminCouponForm } from "@/components/admin/admin-coupon-form";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return { title: `Sửa mã #${id} — Lumi Admin` };
}

function toDateTimeLocal(d: Date | string | null | undefined): string {
  if (!d) return "";
  const date = typeof d === "string" ? new Date(d) : d;
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export default async function AdminCouponEditPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const couponId = BigInt(id);

  const coupon = await prisma.coupon.findUnique({
    where: { id: couponId },
  });

  if (!coupon) notFound();

  const initialValues = {
    id: coupon.id.toString(),
    code: coupon.code,
    name: coupon.name ?? "",
    description: coupon.description ?? "",
    type: coupon.type,
    value: coupon.type === "percent" ? String(Number(coupon.value) / 100) : String(coupon.value),
    minSubtotal: coupon.minSubtotal != null ? String(Number(coupon.minSubtotal)) : "",
    maxDiscount: coupon.maxDiscount != null ? String(Number(coupon.maxDiscount)) : "",
    usageLimit: coupon.usageLimit != null ? String(coupon.usageLimit) : "",
    usageLimitPerUser: coupon.usageLimitPerUser != null ? String(coupon.usageLimitPerUser) : "",
    startsAt: toDateTimeLocal(coupon.startsAt),
    endsAt: toDateTimeLocal(coupon.endsAt),
    isActive: coupon.isActive,
  };

  return (
    <div className="grid gap-6">
      <section>
        <span className="marketing-text">Tiếp thị</span>
        <h1 className="section-title">Sửa mã giảm giá</h1>
      </section>

      <AdminCouponForm mode="edit" initialValues={initialValues} />
    </div>
  );
}
