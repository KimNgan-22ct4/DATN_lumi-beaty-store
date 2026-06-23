"use client";

import { useState } from "react";
import { X } from "lucide-react";

type Props = {
  productId?: bigint;
  colors: string[];
  sizes: string[];
  onChange: (colors: string[], sizes: string[]) => void;
};

const COLOR_PRESETS = [
  { name: "Đen", value: "#171717" },
  { name: "Trắng", value: "#f5f5f5" },
  { name: "Xám", value: "#9ca3af" },
  { name: "Đỏ", value: "#dc2626" },
  { name: "Nude", value: "#d4b896" },
  { name: "Hồng nhạt", value: "#fecdd3" },
  { name: "Hồng đậm", value: "#db2777" },
  { name: "Đỏ Ruby", value: "#9f1239" },
  { name: "Cam đất", value: "#ea580c" },
  { name: "Nâu", value: "#78350f" },
  { name: "Tím", value: "#7c3aed" },
  { name: "Beige", value: "#e8d5c0" },
  { name: "Vàng Gold", value: "#ca8a04" },
];

// Cosmetic volume / shade presets
const VOLUME_PRESETS = [
  "5ml", "10ml", "15ml", "20ml", "25ml", "30ml",
  "50ml", "60ml", "75ml", "100ml", "120ml", "150ml",
  "200ml", "250ml", "500ml",
  "1g", "3g", "5g",
];

export function AdminColorSize({ productId: _productId, colors, sizes, onChange }: Props) {
  const [newColor, setNewColor] = useState("");
  const [newSize, setNewSize] = useState("");

  function addColor(color: string) {
    const trimmed = color.trim();
    if (!trimmed || colors.includes(trimmed)) return;
    onChange([...colors, trimmed], sizes);
    setNewColor("");
  }

  function addSize(size: string) {
    const trimmed = size.trim();
    if (!trimmed || sizes.includes(trimmed)) return;
    onChange(colors, [...sizes, trimmed]);
    setNewSize("");
  }

  function removeColor(color: string) {
    onChange(colors.filter((c) => c !== color), sizes);
  }

  function removeSize(size: string) {
    onChange(colors, sizes.filter((s) => s !== size));
  }

  function togglePreset(colorName: string) {
    if (colors.includes(colorName)) {
      onChange(colors.filter((c) => c !== colorName), sizes);
    } else {
      onChange([...colors, colorName], sizes);
    }
  }

  function toggleVolumeQuick(vol: string) {
    if (sizes.includes(vol)) removeSize(vol);
    else addSize(vol);
  }

  return (
    <div className="admin-form-card">
      <h2 className="admin-form-card__title">Màu sắc / Shade & Dung tích / Volume</h2>

      {/* Màu sắc / Shade */}
      <div className="form-field">
        <label>Màu sắc / Shade (tông son, bảng phấn…)</label>
        <div className="color-size-tags">
          {colors.length === 0 && (
            <span style={{ color: "#9ca3af", fontSize: "0.78rem" }}>Chưa chọn màu nào</span>
          )}
          {colors.map((c) => (
            <span key={c} className="color-size-tag">
              {c}
              <button
                type="button"
                onClick={() => removeColor(c)}
                aria-label={`Xóa ${c}`}
              >
                <X size={12} />
              </button>
            </span>
          ))}
        </div>

        <div className="color-presets">
          {COLOR_PRESETS.map((p) => (
            <button
              key={p.name}
              type="button"
              title={p.name}
              className={`color-preset-btn ${colors.includes(p.name) ? "is-active" : ""}`}
              style={{ backgroundColor: p.value }}
              onClick={() => togglePreset(p.name)}
            >
              {colors.includes(p.name) && (
                <span className="color-preset-check">✓</span>
              )}
            </button>
          ))}
        </div>

        <div className="input-slug-wrap" style={{ marginTop: "0.5rem" }}>
          <input
            type="text"
            className="form-input"
            value={newColor}
            onChange={(e) => setNewColor(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") { e.preventDefault(); addColor(newColor); }
            }}
            placeholder="Nhập tên shade/màu (VD: Ruby Woo, Nude Pink…)"
          />
          <button
            type="button"
            className="btn-secondary"
            style={{ flexShrink: 0, fontSize: "0.78rem", padding: "0.5rem 0.75rem" }}
            onClick={() => addColor(newColor)}
          >
            Thêm
          </button>
        </div>
      </div>

      {/* Dung tích / Volume */}
      <div className="form-field">
        <label>Dung tích / Volume (ml, g, oz…)</label>
        <div className="color-size-tags">
          {sizes.length === 0 && (
            <span style={{ color: "#9ca3af", fontSize: "0.78rem" }}>Chưa chọn dung tích nào</span>
          )}
          {sizes.map((s) => (
            <span key={s} className="color-size-tag">
              {s}
              <button
                type="button"
                onClick={() => removeSize(s)}
                aria-label={`Xóa ${s}`}
              >
                <X size={12} />
              </button>
            </span>
          ))}
        </div>

        <div className="size-quick-btns" style={{ marginTop: "0.5rem", display: "flex", gap: "0.4rem", flexWrap: "wrap" }}>
          {VOLUME_PRESETS.map((vol) => (
            <button
              key={vol}
              type="button"
              className={`size-quick-btn ${sizes.includes(vol) ? "is-selected" : ""}`}
              onClick={() => toggleVolumeQuick(vol)}
            >
              {vol}
            </button>
          ))}
        </div>

        <div className="input-slug-wrap" style={{ marginTop: "0.5rem" }}>
          <input
            type="text"
            className="form-input"
            value={newSize}
            onChange={(e) => setNewSize(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") { e.preventDefault(); addSize(newSize); }
            }}
            placeholder="Nhập dung tích khác (VD: 180ml, 2.5oz, UNIQUE…)"
          />
          <button
            type="button"
            className="btn-secondary"
            style={{ flexShrink: 0, fontSize: "0.78rem", padding: "0.5rem 0.75rem" }}
            onClick={() => addSize(newSize)}
          >
            Thêm
          </button>
        </div>
      </div>
    </div>
  );
}
