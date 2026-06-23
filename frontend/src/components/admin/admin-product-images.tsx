"use client";

import { startTransition, useRef, useState } from "react";
import { useActionState } from "react";
import NextImage from "next/image";
import { Upload, Star, Trash2, Image as ImageIcon } from "lucide-react";
import {
  addProductImageAction,
  setPrimaryImageAction,
  deleteProductImageAction,
  type ImageResult,
} from "@/app/actions/admin-products";
import { useToast } from "@/components/ui/toast-provider";
import { imageUrl } from "@/lib/utils";

type ProductImage = {
  id: bigint;
  path: string;
  alt: string | null;
  isPrimary: boolean;
  sortOrder: number;
};

type Props = {
  productId: bigint;
  images: ProductImage[];
};

export function AdminProductImages({ productId, images }: Props) {
  const { success: toastSuccess } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const [, addAction] = useActionState<ImageResult, FormData>(
    addProductImageAction,
    null as unknown as ImageResult,
  );
  const [, setPrimaryAction] = useActionState<ImageResult, FormData>(
    setPrimaryImageAction,
    null as unknown as ImageResult,
  );
  const [, deleteAction] = useActionState<ImageResult, FormData>(
    deleteProductImageAction,
    null as unknown as ImageResult,
  );

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadError(null);
    setIsUploading(true);

    try {
      const fd = new FormData();
      fd.append("file", file);

      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const data = await res.json();

      if (!res.ok) {
        setUploadError(data.error ?? "Upload thất bại.");
        return;
      }

      // Add image record to product
      const imageFd = new FormData();
      imageFd.append("productId", productId.toString());
      imageFd.append("path", data.path);
      imageFd.append("isPrimary", images.length === 0 ? "1" : "0");
      startTransition(() => {
        addAction(imageFd);
      });

      toastSuccess("Ảnh đã được tải lên.");
    } catch {
      setUploadError("Lỗi kết nối. Vui lòng thử lại.");
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  return (
    <div className="admin-images-manager">
      <div className="admin-images-manager__header">
        <h2 className="admin-images-manager__title">Hình ảnh ({images.length})</h2>
      </div>

      {/* Upload area */}
      <div className="admin-images-upload">
        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
          style={{ display: "none" }}
          onChange={handleFileChange}
        />
        <button
          type="button"
          className="admin-images-upload__btn"
          onClick={() => fileInputRef.current?.click()}
          disabled={isUploading}
        >
          <Upload size={16} />
          {isUploading ? "Đang tải…" : "Tải ảnh lên"}
        </button>
        {uploadError && (
          <p className="field-error" style={{ marginTop: "0.5rem" }}>
            {uploadError}
          </p>
        )}
        <p className="admin-images-upload__hint">
          JPEG, PNG, WebP, GIF, AVIF — tối đa 8 MB
        </p>
      </div>

      {/* Image grid */}
      {images.length === 0 ? (
        <div className="admin-images-empty">
          <ImageIcon size={32} strokeWidth={1.5} />
          <p>Chưa có hình ảnh nào.</p>
        </div>
      ) : (
        <div className="admin-images-grid">
          {images.map((img) => (
            <div key={img.id.toString()} className={`admin-image-card ${img.isPrimary ? "admin-image-card--primary" : ""}`}>
              <div className="admin-image-card__thumb" style={{ position: "relative" }}>
                <NextImage
                  src={imageUrl(img.path) ?? img.path}
                  alt={img.alt ?? ""}
                  fill
                  sizes="(max-width: 768px) 100vw, 200px"
                />
                {img.isPrimary && (
                  <div className="admin-image-card__primary-badge">
                    <Star size={12} fill="currentColor" />
                  </div>
                )}
              </div>

              <div className="admin-image-card__actions">
                {!img.isPrimary && (
                  <form action={setPrimaryAction}>
                    <input type="hidden" name="imageId" value={img.id.toString()} />
                    <button
                      type="submit"
                      className="admin-image-action"
                      title="Đặt làm ảnh chính"
                    >
                      <Star size={14} />
                    </button>
                  </form>
                )}
                <form action={deleteAction}>
                  <input type="hidden" name="imageId" value={img.id.toString()} />
                  <button
                    type="submit"
                    className="admin-image-action admin-image-action--danger"
                    title="Xóa ảnh"
                  >
                    <Trash2 size={14} />
                  </button>
                </form>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
