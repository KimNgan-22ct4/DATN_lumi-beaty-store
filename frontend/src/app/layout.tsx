import type { Metadata } from "next";
import { Montserrat, Playfair_Display, Work_Sans } from "next/font/google";
import Script from "next/script";
import { headers } from "next/headers";
import { ToastProvider } from "@/components/ui/toast-provider";
import { StoreShell } from "@/components/layout/store-shell";
import "./globals.css";

const workSans = Work_Sans({
  subsets: ["latin", "vietnamese"],
  variable: "--font-work",
  display: "swap",
});

const montserrat = Montserrat({
  subsets: ["latin", "vietnamese"],
  variable: "--font-montserrat",
  display: "swap",
});

const playfair = Playfair_Display({
  subsets: ["latin", "vietnamese"],
  variable: "--font-playfair",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "Lumi Beauty — Mỹ phẩm cao cấp cho phụ nữ",
    template: "%s | Lumi Beauty",
  },
  description:
    "Lumi Beauty — Khám phá bộ sưu tập mỹ phẩm cao cấp: Skincare, Makeup, Serum, Cleanser, Nước hoa. Tỏa sáng mỗi ngày.",
  keywords: ["mỹ phẩm", "skincare", "makeup", "serum", "nước hoa", "Lumi Beauty", "mỹ phẩm cao cấp"],
  authors: [{ name: "Lumi Beauty", url: "https://lumibeauty.vn" }],
  creator: "Lumi Beauty",
  metadataBase: new URL(process.env.NEXT_PUBLIC_BASE_URL ?? "http://localhost:3000"),
  openGraph: {
    type: "website",
    locale: "vi_VN",
    siteName: "Lumi Beauty",
    title: "Lumi Beauty — Mỹ phẩm cao cấp cho phụ nữ",
    description: "Khám phá bộ sưu tập mỹ phẩm cao cấp: Skincare, Makeup, Serum, Cleanser, Nước hoa. Tỏa sáng mỗi ngày.",
    images: [
      {
        url: "/images/og-image.png",
        width: 1200,
        height: 630,
        alt: "Lumi Beauty — Tỏa sáng mỗi ngày",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Lumi Beauty — Mỹ phẩm cao cấp cho phụ nữ",
    description: "Khám phá bộ sưu tập mỹ phẩm cao cấp. Tỏa sáng mỗi ngày.",
    images: ["/images/og-image.png"],
  },
  icons: {
    icon: "/favicon.ico",
    shortcut: "/favicon.ico",
    apple: "/images/apple-touch-icon.png",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
    },
  },
};

const extensionAttributeSanitizer = `
(() => {
  const knownNames = new Set(["bis_skin_checked", "bis_register"]);
  const shouldStrip = (name) =>
    knownNames.has(name) ||
    name.startsWith("__processed_") ||
    name === "data-cursor-ref";

  const scrubElement = (node) => {
    if (!(node instanceof Element)) return;
    for (const attr of Array.from(node.attributes)) {
      if (shouldStrip(attr.name)) {
        node.removeAttribute(attr.name);
      }
    }
  };

  const scrubTree = (root) => {
    scrubElement(root);
    if (!(root instanceof Element)) return;
    for (const el of root.querySelectorAll("*")) {
      scrubElement(el);
    }
  };

  scrubTree(document.documentElement);

  const observer = new MutationObserver((records) => {
    for (const record of records) {
      if (record.type === "attributes") {
        scrubElement(record.target);
      }
      for (const node of record.addedNodes) {
        scrubTree(node);
      }
    }
  });

  observer.observe(document.documentElement, {
    subtree: true,
    childList: true,
    attributes: true,
  });

  window.addEventListener("load", () => observer.disconnect(), { once: true });
  setTimeout(() => observer.disconnect(), 5000);
})();
`;

const AUTH_ROUTES = ["/login", "/register", "/forgot-password", "/reset-password", "/verify-email"];

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const pathname = (await headers()).get("x-pathname") ?? "/";

  const isStoreRoute =
    !pathname.startsWith("/admin") &&
    !pathname.startsWith("/api") &&
    !AUTH_ROUTES.some((p) => pathname === p || pathname.startsWith(p + "/"));

  return (
    <html
      lang="vi"
      className={`${workSans.variable} ${montserrat.variable} ${playfair.variable}`}
      data-scroll-behavior="smooth"
      suppressHydrationWarning
    >
      <body className={montserrat.className} suppressHydrationWarning>
        <Script id="strip-extension-hydration-attrs" strategy="beforeInteractive">
          {extensionAttributeSanitizer}
        </Script>
        <ToastProvider>
          {isStoreRoute ? <StoreShell>{children}</StoreShell> : children}
        </ToastProvider>
      </body>
    </html>
  );
}
