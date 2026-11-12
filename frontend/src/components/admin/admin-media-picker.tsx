"use client";

import { useEffect, useState } from "react";
import NextImage from "next/image";
import { Check, Search, X } from "lucide-react";
import { MEDIA_UNCATEGORIZED, mediaLabel, type MediaCategory, type MediaListResult } from "@/lib/media-shared";
import { imageUrl } from "@/lib/utils";

type Props = {
  /** Đường dẫn các ảnh sản phẩm đã có: hiển thị mờ và không chọn được */
  attachedPaths: string[];
  isSaving: boolean;
  onClose: () => void;
  onPick: (mediaIds: string[]) => void;
};

/** Các danh mục cho thẻ select: nhóm theo danh mục cha. */
export function MediaCategoryOptions({ categories }: { categories: MediaCategory[] }) {
  return categories.map((parent) => (
    <optgroup key={parent.id} label={parent.name}>
      <option value={parent.id}>Tất cả {parent.name}</option>
      {parent.children.map((child) => (
        <option key={child.id} value={child.id}>{child.name}</option>
      ))}
    </optgroup>
  ));
}

/** Hộp chọn ảnh có sẵn trong kho cho form sản phẩm. */
export function AdminMediaPicker({ attachedPaths, isSaving, onClose, onPick }: Props) {
  const [searchText, setSearchText] = useState("");
  const [query, setQuery] = useState({ q: "", cat: "", page: 1 });
  const [categories, setCategories] = useState<MediaCategory[]>([]);
  const [data, setData] = useState<MediaListResult | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams({ q: query.q, cat: query.cat, page: String(query.page) });
    fetch(`/api/media?${params}`, { signal: controller.signal })
      .then((res) => {
        if (!res.ok) throw new Error(String(res.status));
        return res.json();
      })
      .then((result: MediaListResult) => {
        setData(result);
        setCategories(result.categories);
        setLoadError(false);
      })
      .catch((err) => {
        if (err.name !== "AbortError") setLoadError(true);
      });
    return () => controller.abort();
  }, [query]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  function toggle(id: string) {
    setSelected((current) => (current.includes(id) ? current.filter((x) => x !== id) : [...current, id]));
  }

  return (
    <div className="media-picker-backdrop" onClick={onClose}>
      <div
        className="media-picker"
        role="dialog"
        aria-modal="true"
        aria-label="Chọn từ kho ảnh"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="media-detail__header">
          <h2>Chọn từ kho ảnh</h2>
          <button type="button" className="admin-image-action" onClick={onClose} aria-label="Đóng">
            <X size={16} />
          </button>
        </header>

        <form
          className="admin-list-filters"
          onSubmit={(e) => {
            e.preventDefault();
            setQuery((current) => ({ ...current, q: searchText.trim(), page: 1 }));
          }}
        >
          <div className="admin-list-filters__search">
            <Search size={16} />
            <input
              className="form-input"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="Tìm theo tên sản phẩm"
              autoFocus
            />
          </div>
          <select
            className="form-input"
            aria-label="Lọc theo danh mục"
            value={query.cat}
            onChange={(e) => setQuery((current) => ({ ...current, cat: e.target.value, page: 1 }))}
          >
            <option value="">Tất cả danh mục</option>
            <MediaCategoryOptions categories={categories} />
            <option value={MEDIA_UNCATEGORIZED}>Khác</option>
          </select>
          <button className="btn-secondary" type="submit">Tìm kiếm</button>
        </form>

        <div className="media-picker__body">
          {loadError ? <p className="field-error">Không tải được kho ảnh. Vui lòng thử lại.</p> : null}
          {!data && !loadError ? <p className="media-picker__note">Đang tải…</p> : null}
          {data?.items.length === 0 ? <p className="media-picker__note">Không có ảnh nào phù hợp.</p> : null}
          <div className="media-grid media-grid--picker">
            {data?.items.map((item) => {
              const attached = attachedPaths.includes(item.path);
              const isSelected = selected.includes(item.id);
              const name = mediaLabel(item);
              return (
                <button
                  key={item.id}
                  type="button"
                  disabled={attached}
                  aria-pressed={isSelected}
                  className={`media-card ${isSelected ? "media-card--selected" : ""} ${attached ? "media-card--attached" : ""}`}
                  onClick={() => toggle(item.id)}
                >
                  <span className="media-card__thumb">
                    <NextImage
                      src={imageUrl(item.thumbPath) ?? item.thumbPath}
                      alt={name}
                      fill
                      sizes="160px"
                    />
                    {isSelected ? (
                      <span className="media-card__flag">
                        <Check size={12} />
                      </span>
                    ) : null}
                  </span>
                  <span className="media-card__name">{name}</span>
                  {attached ? <span className="media-card__note">Đã có trong sản phẩm</span> : null}
                </button>
              );
            })}
          </div>
        </div>

        <footer className="media-picker__footer">
          <div className="admin-pagination__btns">
            <button
              type="button"
              className="btn-secondary"
              disabled={!data || data.page <= 1}
              onClick={() => setQuery((current) => ({ ...current, page: current.page - 1 }))}
            >
              Trước
            </button>
            <span className="admin-pagination__info">{data ? `${data.page} / ${data.pageCount}` : ""}</span>
            <button
              type="button"
              className="btn-secondary"
              disabled={!data || data.page >= data.pageCount}
              onClick={() => setQuery((current) => ({ ...current, page: current.page + 1 }))}
            >
              Sau
            </button>
          </div>
          <button
            type="button"
            className="btn-primary"
            disabled={selected.length === 0 || isSaving}
            onClick={() => onPick(selected)}
          >
            {isSaving ? "Đang thêm…" : `Thêm ${selected.length} ảnh`}
          </button>
        </footer>
      </div>
    </div>
  );
}
