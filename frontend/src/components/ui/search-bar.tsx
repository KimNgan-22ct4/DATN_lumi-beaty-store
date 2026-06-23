"use client";

import { Search, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";

export function SearchBar({
  defaultValue = "",
  placeholder = "Tìm sản phẩm mỹ phẩm, skincare…",
  size = "default",
}: {
  defaultValue?: string;
  placeholder?: string;
  size?: "default" | "large";
}) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [q, setQ] = useState(defaultValue);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const val = inputRef.current?.value?.trim() ?? q.trim();
    if (!val) return;
    router.push(`/search?q=${encodeURIComponent(val)}`);
  }

  function handleClear() {
    setQ("");
    inputRef.current?.focus();
  }

  return (
    <form
      onSubmit={handleSubmit}
      className={`search-bar search-bar--${size}`}
      role="search"
    >
      <span className="search-bar__icon" aria-hidden>
        <Search size={size === "large" ? 20 : 16} />
      </span>
      <input
        ref={inputRef}
        type="search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder={placeholder}
        className="search-bar__input"
        aria-label={placeholder}
        autoComplete="off"
      />
      {q ? (
        <button
          type="button"
          className="search-bar__clear"
          aria-label="Xóa tìm kiếm"
          onClick={handleClear}
        >
          <X size={14} />
        </button>
      ) : null}
      <button type="submit" className="search-bar__btn">
        Tìm kiếm
      </button>
    </form>
  );
}
