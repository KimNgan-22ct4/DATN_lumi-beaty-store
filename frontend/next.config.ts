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
    minimumCacheTTL: 3600, // 1 hour cache for optimized images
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
        // Local uploaded images
        protocol: "https",
        hostname: "localhost",
      },
      {
        // Render.com deployed app uploads
        protocol: "https",
        hostname: "**.onrender.com",
      },
      {
        // Support any hostname for uploads
        protocol: "https",
        hostname: "**",
      },
      {
        protocol: "http",
        hostname: "localhost",
      },
    ],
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
      // Cache-Control headers only in production to avoid dev warnings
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
