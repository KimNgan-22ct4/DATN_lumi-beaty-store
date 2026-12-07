import type { NextConfig } from "next";
import path from "path";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  compress: true,
  // Cho phép mở trang dev từ điện thoại / máy khác trong mạng LAN (http://192.168.x.x:3000).
  // Thiếu dòng này Next 16 chặn file JS của dev server -> trang không chạy được nút bấm nào (kể cả camera).
  allowedDevOrigins: ["192.168.*.*", "10.*.*.*"],
  turbopack: {
    root: path.resolve(__dirname, ".."),
  },

  // Standalone output for Docker/Railway deployment
  output: "standalone",

  images: {
    unoptimized: true,
    minimumCacheTTL: 3600,
    formats: ["image/avif", "image/webp"],
    deviceSizes: [640, 750, 828, 1080, 1200, 1920, 2048],
    imageSizes: [16, 32, 48, 64, 96, 128, 256, 384],
    remotePatterns: [
      {
        protocol: "https",
        hostname: "images.unsplash.com",
      },
      {
        protocol: "https",
        hostname: "picsum.photos",
      },
      {
        protocol: "https",
        hostname: "**.example.com",
      },
      {
        protocol: "https",
        hostname: "localhost",
      },
      {
        protocol: "https",
        hostname: "**.onrender.com",
      },
      {
        protocol: "https",
        hostname: "**",
      },
      {
        protocol: "http",
        hostname: "localhost",
      },
    ],
  },

  // Ảnh tải lên sau khi deploy nằm ở ổ bền /data, không có trong public/ -> chuyển sang route đọc file từ /data
  async rewrites() {
    return {
      beforeFiles: [],
      afterFiles: [{ source: "/uploads/:path*", destination: "/api/uploads/:path*" }],
      fallback: [],
    };
  },

  async headers() {
    const isProd = process.env.NODE_ENV === "production";
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-XSS-Protection", value: "1; mode=block" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Accept-Encoding", value: "gzip, br, deflate" },
        ],
      },
      ...(isProd ? [
        {
          source: "/_next/static/(.*)",
          headers: [
            { key: "Cache-Control", value: "public, max-age=31536000, immutable" },
          ],
        },
        {
          source: "/_next/image(.*)",
          headers: [
            { key: "Cache-Control", value: "public, max-age=3600, stale-while-revalidate=86400" },
          ],
        },
      ] : []),
    ];
  },
};

export default nextConfig;
