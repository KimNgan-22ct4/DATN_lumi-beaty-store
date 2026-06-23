import type { Metadata } from "next";
import { AdminShell } from "@/components/admin/admin-shell";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: {
    default: "Admin — Lumi Beauty",
    template: "%s",
  },
  robots: { index: false, follow: false },
};

export default function Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <AdminShell>{children}</AdminShell>;
}
