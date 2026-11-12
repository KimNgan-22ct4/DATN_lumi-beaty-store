"use client";

import { useRef, useState, useTransition } from "react";
import { useActionState } from "react";
import NextImage from "next/image";
import { Upload, Star, Trash2, Image as ImageIcon, Images } from "lucide-react";
import { attachMediaToProductAction } from "@/app/actions/admin-media";
import {
  setPrimaryImageAction,
  deleteProductImageAction,
  type ImageResult,
} from "@/app/actions/admin-products";
import { AdminMediaPicker } from "@/components/admin/admin-media-picker";
import { useToast } from "@/components/ui/toast-provider";
import { MEDIA_ACCEPT, uploadMediaFile, validateMediaFile } from "@/lib/media-shared";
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
  const { success: toastSuccess, error: toastError } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isPickerOpen, setIsPickerOpen] = useState(false);
  const [isAttaching, startAttach] = useTransition();

  const [, setPrimaryAction] = useActionState<ImageResult, FormData>(
    setPrimaryImageAction,
    null as unknown as ImageResult,
  );
  const [, deleteAction] = useActionState<ImageResult, FormData>(
    deleteProductImageAction,
    null as unknown as ImageResult,
  );

  /** Ảnh tải lên ở đây cũng vào kho ảnh, rồi gắn vào sản phẩm này */
  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    if (!files.length) return;

    setUploadError(null);
    setIsUploading(true);

    const mediaIds: string[] = [];
    const errors: string[] = [];
    for (const file of files) {
      const invalid = validateMediaFile(file);
      if (invalid) {
        errors.push(`${file.name}: ${invalid}`);
        continue;
      }
      try {
        const uploaded = await uploadMediaFile(file);
        mediaIds.push(uploaded.id);
      } catch (err) {
        errors.push(`${file.name}: ${(err as Error).message}`);
      }
    }
    if (errors.length) setUploadError(errors.join(" "));
    setIsUploading(false);
    if (fileInputRef.current) fileInputRef.current.value = "";
    if (mediaIds.length) attachMedia(mediaIds);
  }

  function attachMedia(mediaIds: string[]) {
    startAttach(async () => {
      const result = await attachMediaToProductAction(productId.toString(), mediaIds);
      if (result.ok) {
        toastSuccess(result.message);
        setIsPickerOpen(false);
      } else {
        toastError(result.message);
      }
    });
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
          accept={MEDIA_ACCEPT}
          multiple
          style={{ display: "none" }}
          onChange={handleFileChange}
        />
        <div className="media-upload-actions">
          <button
            type="button"
            className="admin-images-upload__btn"
            onClick={() => fileInputRef.current?.click()}
            disabled={isUploading || isAttaching}
          >
            <Upload size={16} />
            {isUploading ? "Đang tải…" : "Tải ảnh lên"}
          </button>
          <button
            type="button"
            className="admin-images-upload__btn"
            onClick={() => setIsPickerOpen(true)}
            disabled={isUploading || isAttaching}
          >
            <Images size={16} />
            Chọn từ kho ảnh
          </button>
        </div>
        {uploadError && (
          <p className="field-error" style={{ marginTop: "0.5rem" }}>
            {uploadError}
          </p>
        )}
        <p className="admin-images-upload__hint">
          JPEG, PNG, WebP, AVIF — tối đa 8 MB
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
                    title="Gỡ khỏi sản phẩm (ảnh vẫn còn trong kho)"
                  >
                    <Trash2 size={14} />
                  </button>
                </form>
              </div>
            </div>
          ))}
        </div>
      )}

      {isPickerOpen && (
        <AdminMediaPicker
          attachedPaths={images.map((img) => img.path)}
          isSaving={isAttaching}
          onClose={() => setIsPickerOpen(false)}
          onPick={attachMedia}
        />
      )}
    </div>
  );
}
