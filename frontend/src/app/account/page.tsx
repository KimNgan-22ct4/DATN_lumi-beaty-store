import { redirect } from "next/navigation";
import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { getAccountData } from "@/lib/store";
import { AccountTabs } from "@/components/account/account-tabs";
import { Info } from "lucide-react";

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

  const data = await getAccountData(user.id);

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
          activeTab={tab}
        />
      </div>
    </div>
  );
}
