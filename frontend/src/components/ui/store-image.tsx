"use client";

import NextImage from "next/image";
import { imageUrl } from "@/lib/utils";

type StoreImageProps = {
  /** Đường dẫn ảnh từ DB (hoặc URL đầy đủ) */
  src?: string | null;
  alt: string;
  /** Kích thước cố định (dùng khi biết trước) */
  width?: number;
  height?: number;
  /** Dùng fill mode — parent phải có position:relative */
  fill?: boolean;
  /** CSS className */
  className?: string;
  /** Priority loading cho LCP images (hero, card đầu tiên) */
  priority?: boolean;
  /** sizes attribute cho responsive */
  sizes?: string;
  /** Alt text khi src null */
  fallback?: string;
  onClick?: () => void;
};

/**
 * Wrapper cho next/image với logic chuẩn hóa URL ảnh từ store.
 * - Tự động chuyển đổi sang WebP / AVIF
 * - Tự động lazy-load (trừ priority)
 * - Cache 1 giờ ở CDN edge
 */
export function StoreImage({
  src,
  alt,
  width,
  height,
  fill,
  className,
  priority,
  sizes,
  fallback,
  onClick,
}: StoreImageProps) {
  const resolvedSrc = imageUrl(src) ?? fallback;

  if (!resolvedSrc) {
    return (
      <div
        className={`store-image-placeholder ${className ?? ""}`}
        style={{ width, height }}
        aria-label={alt}
      />
    );
  }

  return (
    <NextImage
      src={resolvedSrc}
      alt={alt}
      width={fill ? undefined : (width ?? 400)}
      height={fill ? undefined : (height ?? 400)}
      fill={fill}
      className={className}
      loading={priority ? undefined : "lazy"}
      decoding={priority ? "sync" : "async"}
      sizes={sizes ?? "(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 400px"}
      priority={priority}
      onClick={onClick}
    />
  );
}
