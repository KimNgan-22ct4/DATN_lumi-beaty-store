"use client";

import { useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import NextImage from "next/image";
import Link from "next/link";
import { CheckCircle2, Image as ImageIcon, Search, Trash2, TriangleAlert, Upload, X } from "lucide-react";
import { deleteMediaAction, setMediaCategoryAction } from "@/app/actions/admin-media";
import { MediaCategoryOptions } from "@/components/admin/admin-media-picker";
import { useToast } from "@/components/ui/toast-provider";
import {
  formatBytes,
  MEDIA_ACCEPT,
  MEDIA_UNCATEGORIZED,
  mediaLabel,
  uploadMediaFile,
  validateMediaFile,
  type MediaCategory,
  type MediaItem,
} from "@/lib/media-shared";
import { imageUrl } from "@/lib/utils";

const UPLOAD_CONCURRENCY = 3;
const SEARCH_DELAY_MS = 300;

type UploadRow = {
  key: number;
  name: string;
  status: "waiting" | "uploading" | "done" | "duplicate" | "error";
  percent: number;
  error?: string;
};

/** categoryId: danh mục đang xem; ảnh tải lên lúc đó thuộc danh mục này. */
function useMediaUpload(categoryId: string | undefined) {
  const router = useRouter();
  const nextKey = useRef(0);
  const [rows, setRows] = useState<UploadRow[]>([]);
  const isBusy = rows.some((row) => row.status === "waiting" || row.status === "uploading");

  function patch(key: number, change: Partial<UploadRow>) {
    setRows((current) => current.map((row) => (row.key === key ? { ...row, ...change } : row)));
  }

  async function handleFiles(fileList: FileList | null) {
    if (!fileList?.length) return;
    const queued = Array.from(fileList).map((file) => {
      const error = validateMediaFile(file);
      const row: UploadRow = {
        key: nextKey.current++,
        name: file.name,
        status: error ? "error" : "waiting",
        percent: 0,
        error: error ?? undefined,
      };
      return { file, row };
    });
    setRows((current) => [...queued.map(({ row }) => row), ...current]);

    const pending = queued.filter(({ row }) => row.status === "waiting");
    let saved = 0;
    const worker = async () => {
      for (let item = pending.shift(); item; item = pending.shift()) {
        const { file, row } = item;
        patch(row.key, { status: "uploading" });
        try {
          const result = await uploadMediaFile(file, (percent) => patch(row.key, { percent }), categoryId);
          patch(row.key, { status: result.duplicate ? "duplicate" : "done", percent: 100 });
          if (!result.duplicate) saved++;
        } catch (err) {
          patch(row.key, { status: "error", error: (err as Error).message });
        }
      }
    };
    await Promise.all(Array.from({ length: UPLOAD_CONCURRENCY }, worker));
    if (saved > 0) router.refresh();
  }

  return { rows, isBusy, handleFiles, clear: () => setRows([]) };
}

/** Ô tìm kiếm tự lọc khi gõ; trạng thái lọc nằm trên URL. */
function MediaSearch({ q, cat }: { q: string; cat: string }) {
  const router = useRouter();
  const [text, setText] = useState(q);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    const nextQ = text.trim();
    if (nextQ === q) return;
    const timer = setTimeout(() => {
      const params = new URLSearchParams();
      if (nextQ) params.set("q", nextQ);
      if (cat) params.set("cat", cat);
      const query = params.toString();
      startTransition(() => {
        router.replace(query ? `/admin/media?${query}` : "/admin/media", { scroll: false });
      });
    }, SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [text, q, cat, router]);

  return (
    <div className={`media-search ${isPending ? "media-search--pending" : ""}`}>
      <Search size={16} />
      <input
        type="search"
        className="form-input"
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Tìm theo tên sản phẩm"
        aria-label="Tìm ảnh theo tên sản phẩm"
      />
    </div>
  );
}

function MediaDetail({
  item,
  categories,
  onClose,
}: {
  item: MediaItem;
  categories: MediaCategory[];
  onClose: () => void;
}) {
  const { success, error } = useToast();
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  function changeCategory(categoryId: string) {
    startTransition(async () => {
      const result = await setMediaCategoryAction(item.id, categoryId);
      if (result.ok) success(result.message);
      else error(result.message);
    });
  }

  function remove() {
    const used = item.products.length;
    const question = used
      ? `Ảnh này đang được ${used} sản phẩm sử dụng và sẽ bị gỡ khỏi các sản phẩm đó. Vẫn xóa vĩnh viễn?`
      : "Xóa vĩnh viễn ảnh này?";
    if (!window.confirm(question)) return;
    startTransition(async () => {
      const result = await deleteMediaAction(item.id, true);
      if (result.ok) {
        success(result.message);
        onClose();
      } else {
        error(result.message);
      }
    });
  }

  return (
    <div className="media-detail-backdrop" onClick={onClose}>
      <aside
        className="media-detail"
        role="dialog"
        aria-modal="true"
        aria-label={`Chi tiết ảnh ${mediaLabel(item)}`}
        onClick={(e) => e.stopPropagation()}
      >
        <header className="media-detail__header">
          <h2>Chi tiết ảnh</h2>
          <button type="button" className="admin-image-action" onClick={onClose} aria-label="Đóng">
            <X size={16} />
          </button>
        </header>

        <div className="media-detail__preview">
          <NextImage src={imageUrl(item.path) ?? item.path} alt={mediaLabel(item)} fill sizes="400px" />
        </div>

        <div className="media-detail__products">
          <h3>Sản phẩm</h3>
          {item.products.length === 0 ? (
            <>
            <p>
              {item.duplicateOf
                ? `Ảnh chưa gắn, trùng y hệt ảnh của "${item.duplicateOf}".`
                : "Ảnh chưa gắn với sản phẩm nào."}
            </p>
            <label className="media-detail__category">
              <span>Danh mục</span>
              <select
                className="form-input"
                value={item.categoryId ?? ""}
                disabled={isPending}
                onChange={(e) => changeCategory(e.target.value)}
              >
                <option value="">Khác</option>
                <MediaCategoryOptions categories={categories} />
              </select>
            </label>
            </>
          ) : (
            <ul>
              {item.products.map((product) => (
                <li key={product.id}>
                  <Link href={`/admin/products/${product.id}`}>{product.name}</Link>
                  {product.category ? <span className="badge badge--gray">{product.category}</span> : null}
                  {product.isPrimary ? <span className="badge badge--green">Ảnh chính</span> : null}
                  {product.detailIndex ? <span className="badge badge--gray">Chi tiết {product.detailIndex}</span> : null}
                  {!product.isActive ? <span className="badge badge--gray">Đã ẩn</span> : null}
                </li>
              ))}
            </ul>
          )}
        </div>

        <dl className="media-detail__facts">
          <dt>Kích thước</dt>
          <dd>{item.width && item.height ? `${item.width} × ${item.height} px` : "-"}</dd>
          <dt>Dung lượng</dt>
          <dd>{formatBytes(item.sizeBytes)}</dd>
          <dt>Ngày thêm</dt>
          <dd>{new Date(item.createdAt).toLocaleDateString("vi-VN")}</dd>
        </dl>

        <button type="button" className="media-detail__delete" onClick={remove} disabled={isPending}>
          <Trash2 size={15} /> Xóa khỏi kho
        </button>
      </aside>
    </div>
  );
}

type LibraryProps = {
  items: MediaItem[];
  q: string;
  cat: string;
  categories: MediaCategory[];
  sidebar: ReactNode;
  pagination: ReactNode;
};

export function AdminMediaLibrary({ items, q, cat, categories, sidebar, pagination }: LibraryProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [isOver, setIsOver] = useState(false);
  const { rows, isBusy, handleFiles, clear } = useMediaUpload(cat && cat !== MEDIA_UNCATEGORIZED ? cat : undefined);
  const selected = items.find((item) => item.id === selectedId) ?? null;

  return (
    <div
      className={`media-page ${isOver ? "media-page--over" : ""}`}
      onDragOver={(e) => {
        e.preventDefault();
        setIsOver(true);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setIsOver(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setIsOver(false);
        handleFiles(e.dataTransfer.files);
      }}
    >
      <header className="media-page__header">
        <div>
          <span className="marketing-text">Quản lý hình ảnh</span>
          <h1 className="section-title">Kho ảnh</h1>
        </div>
        <button type="button" className="btn-primary media-page__upload" onClick={() => inputRef.current?.click()}>
          <Upload size={16} />
          {isBusy ? "Đang tải…" : "Tải ảnh lên"}
        </button>
        <input
          ref={inputRef}
          type="file"
          multiple
          hidden
          accept={MEDIA_ACCEPT}
          onChange={(e) => {
            handleFiles(e.target.files);
            e.target.value = "";
          }}
        />
      </header>

      {rows.length > 0 ? (
        <div className="panel media-upload-panel">
          <ul className="media-upload-list">
            {rows.map((row) => (
              <li key={row.key} className={`media-upload-row media-upload-row--${row.status}`}>
                <span className="media-upload-row__name">{row.name}</span>
                {row.status === "uploading" || row.status === "waiting" ? (
                  <progress max={100} value={row.percent} aria-label={`Tiến trình tải ${row.name}`} />
                ) : null}
                <span className="media-upload-row__status">
                  {row.status === "waiting" && "Đang chờ"}
                  {row.status === "uploading" && `${row.percent}%`}
                  {row.status === "done" && <><CheckCircle2 size={14} /> Xong</>}
                  {row.status === "duplicate" && "Ảnh đã có trong kho"}
                  {row.status === "error" && <><TriangleAlert size={14} /> {row.error}</>}
                </span>
              </li>
            ))}
          </ul>
          {!isBusy ? (
            <button type="button" className="admin-image-action" onClick={clear} aria-label="Đóng danh sách tải ảnh">
              <X size={14} />
            </button>
          ) : null}
        </div>
      ) : null}

      <div className="media-layout">
        <aside className="panel media-layout__sidebar">{sidebar}</aside>

        <div className="media-layout__main">
          <MediaSearch q={q} cat={cat} />

          {items.length === 0 ? (
            <div className="admin-images-empty">
              <ImageIcon size={32} strokeWidth={1.5} />
              <p>Không có ảnh nào phù hợp.</p>
            </div>
          ) : (
            <div className="media-grid">
              {items.map((item) => {
                const name = mediaLabel(item);
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={`media-card ${selectedId === item.id ? "media-card--selected" : ""}`}
                    onClick={() => setSelectedId(item.id)}
                  >
                    <span className="media-card__thumb">
                      <NextImage
                        src={imageUrl(item.thumbPath) ?? item.thumbPath}
                        alt={name}
                        fill
                        sizes="(max-width: 768px) 50vw, 220px"
                      />
                    </span>
                    <span className="media-card__name">{name}</span>
                  </button>
                );
              })}
            </div>
          )}

          {pagination}
        </div>
      </div>

      {selected ? (
        <MediaDetail
          key={selected.id}
          item={selected}
          categories={categories}
          onClose={() => setSelectedId(null)}
        />
      ) : null}
    </div>
  );
}
