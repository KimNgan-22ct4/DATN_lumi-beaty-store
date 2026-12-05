import { redirect } from "next/navigation";
import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { getAccountData } from "@/lib/store";
import { prisma } from "@/lib/prisma";
import { AccountTabs } from "@/components/account/account-tabs";
import { Info } from "lucide-react";
import { REVIEW_WINDOW_DAYS, addDays, daysUntil } from "@/lib/reviews-shared";

export const metadata = { title: "Tài khoản — Lumi Beauty" };

function EmailVerificationBanner({ emailVerifiedAt }: { emailVerifiedAt: Date | null }) {
  if (emailVerifiedAt) return null;

  return (
    <div className="email-verify-banner" role="alert">
      <div className="container-shell">
        <div className="email-verify-banner__inner">
          <div className="email-verify-banner__msg">
            <Info size={16} aria-hidden />
            <span>
              Email của bạn chưa được xác minh. Một số tính năng có thể bị giới hạn.
            </span>
          </div>
          <div className="email-verify-banner__actions">
            <Link href="/verify-email/resend" className="email-verify-banner__resend">
              Gửi lại email xác minh
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

export default async function AccountPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?redirect=/account");

  const params = await searchParams;
  const tab = String(params.tab ?? "profile");

  const [data, skinRows, deliveredOrders, reviewedRows] = await Promise.all([
    getAccountData(user.id),
    prisma.skinAnalysis.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: 20,
      select: { id: true, createdAt: true, skinType: true, overallScore: true, skinAge: true, concerns: true, metrics: true },
    }),
    prisma.order.findMany({
      where: { userId: user.id, OR: [{ status: "delivered" }, { fulfillmentStatus: "delivered" }] },
      select: { id: true, deliveredAt: true, updatedAt: true, placedAt: true, items: { select: { productId: true } } },
    }),
    prisma.review.findMany({
      where: { userId: user.id, status: { not: "rejected" } },
      select: { productId: true },
    }),
  ]);
  const reviewed = new Set(reviewedRows.map((r) => r.productId.toString()));
  const reviewPending: Record<string, number> = {};
  for (const o of deliveredOrders) {
    const deliveredOn = o.deliveredAt ?? o.updatedAt ?? o.placedAt;
    if (!deliveredOn || daysUntil(addDays(deliveredOn, REVIEW_WINDOW_DAYS)) <= 0) continue;
    const waiting = new Set(
      o.items.map((it) => it.productId?.toString()).filter((id): id is string => !!id && !reviewed.has(id)),
    );
    if (waiting.size) reviewPending[o.id.toString()] = waiting.size;
  }
  const skinHistory = skinRows.map((r) => ({
    id: r.id.toString(),
    createdAt: r.createdAt.toISOString(),
    skinType: r.skinType,
    overallScore: r.overallScore,
    skinAge: r.skinAge,
    concerns: Array.isArray(r.concerns) ? (r.concerns as string[]) : [],
    metrics: r.metrics && typeof r.metrics === "object" ? (r.metrics as Record<string, number>) : {},
  }));

  return (
    <div className="account-page">
      <EmailVerificationBanner emailVerifiedAt={user.emailVerifiedAt} />

      <header className="account-page__masthead">
        <div className="container-shell">
          <div className="account-page__user">
            <div className="account-page__avatar" aria-hidden>
              {user.name.charAt(0).toUpperCase()}
            </div>
            <div>
              <h1 className="account-page__name">{user.name}</h1>
              <p className="account-page__email">{user.email}</p>
            </div>
          </div>
        </div>
      </header>

      <div className="container-shell account-page__body">
        <AccountTabs
          user={user}
          orders={data.orders}
          addresses={data.addresses}
          skinHistory={skinHistory}
          reviewPending={reviewPending}
          activeTab={tab}
        />
      </div>
    </div>
  );
}
