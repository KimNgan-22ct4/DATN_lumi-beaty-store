"use client";

import NextImage from "next/image";
import { imageUrl } from "@/lib/utils";

type StoreImageProps = {
  src?: string | null;
  alt: string;
  width?: number;
  height?: number;
  fill?: boolean;
  className?: string;
  priority?: boolean;
  sizes?: string;
  fallback?: string;
  onClick?: () => void;
};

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
