export const MEDIA_ACCEPT = "image/jpeg,image/png,image/webp,image/avif";
export const MEDIA_MAX_SIZE = 8 * 1024 * 1024; // 8 MB
export const MEDIA_UNCATEGORIZED = "khac";

export type MediaProductRef = {
  id: string;
  name: string;
  category: string | null;
  detailIndex: number | null;
  isPrimary: boolean;
  isActive: boolean;
};

export type MediaCategory = {
  id: string;
  name: string;
  children: MediaCategory[];
};

export type MediaItem = {
  id: string;
  path: string;
  thumbPath: string;
  fileName: string;
  mimeType: string | null;
  sizeBytes: number | null;
  width: number | null;
  height: number | null;
  alt: string | null;
  external: boolean;
  createdAt: string;
  uploadedBy: string | null;
  categoryId: string | null;
  products: MediaProductRef[];
  duplicateOf: string | null;
};

export type MediaUploadResult = MediaItem & { duplicate: boolean };

export type MediaListResult = {
  items: MediaItem[];
  total: number;
  page: number;
  pageCount: number;
  categories: MediaCategory[];
};

export function mediaLabel(item: MediaItem): string {
  const product = item.products[0];
  if (product) {
    return product.detailIndex === null ? product.name : `${product.name}_ct${product.detailIndex}`;
  }
  if (item.duplicateOf) return `${item.duplicateOf}_trung`;
  if (item.path.startsWith("/product-images/")) {
    const words = item.fileName.replace(/\.[^.]+$/, "").replace(/-/g, " ");
    return words.charAt(0).toUpperCase() + words.slice(1);
  }
  return "Chưa gắn sản phẩm";
}

export function formatBytes(bytes: number | null) {
  if (bytes === null) return "-";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1).replace(".", ",")} MB`;
}

export function validateMediaFile(file: File): string | null {
  if (!MEDIA_ACCEPT.split(",").includes(file.type)) {
    return "Chỉ chấp nhận JPEG, PNG, WebP, AVIF.";
  }
  if (file.size > MEDIA_MAX_SIZE) return "Dung lượng tối đa 8 MB.";
  return null;
}

export function uploadMediaFile(
  file: File,
  onProgress?: (percent: number) => void,
  categoryId?: string,
): Promise<MediaUploadResult> {
  return new Promise((resolve, reject) => {
    const fd = new FormData();
    fd.append("file", file);
    if (categoryId) fd.append("categoryId", categoryId);

    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/upload");
    xhr.responseType = "json";
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress?.(Math.round((e.loaded / e.total) * 100));
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) resolve(xhr.response);
      else reject(new Error(xhr.response?.error ?? "Tải ảnh thất bại."));
    };
    xhr.onerror = () => reject(new Error("Lỗi kết nối. Vui lòng thử lại."));
    xhr.send(fd);
  });
}
