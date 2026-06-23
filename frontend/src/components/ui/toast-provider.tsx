"use client";

import {
  createContext,
  useCallback,
  useContext,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { CheckCircle, AlertCircle, X } from "lucide-react";
import { cn } from "@/lib/utils";

/* ── Types ──────────────────────────────────────────────────────────────── */
type ToastVariant = "success" | "error" | "info";

type ToastItem = {
  id: string;
  message: string;
  variant: ToastVariant;
};

type ToastContextValue = {
  toast: (message: string, variant?: ToastVariant) => void;
  /** Shortcuts */
  success: (message: string) => void;
  error: (message: string) => void;
};

/* ── Context ────────────────────────────────────────────────────────────── */
const ToastContext = createContext<ToastContextValue | null>(null);

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used inside <ToastProvider>");
  return ctx;
}

/* ── Toast icon by variant ─────────────────────────────────────────────── */
function ToastIcon({ variant }: { variant: ToastVariant }) {
  if (variant === "success") {
    return <CheckCircle size={18} color="var(--success, #24613f)" />;
  }
  if (variant === "error") {
    return <AlertCircle size={18} color="var(--danger, #9e3131)" />;
  }
  return <AlertCircle size={18} color="var(--ink, #111111)" />;
}

/* ── Single toast item ─────────────────────────────────────────────────── */
function ToastEntry({
  item,
  onDismiss,
}: {
  item: ToastItem;
  onDismiss: (id: string) => void;
}) {
  return (
    <div
      role="alert"
      aria-live="polite"
      className={cn(
        "toast-entry",
        item.variant === "success" && "toast-entry--success",
        item.variant === "error" && "toast-entry--error",
      )}
    >
      <ToastIcon variant={item.variant} />
      <span className="toast-entry__msg">{item.message}</span>
      <button
        className="toast-entry__close"
        onClick={() => onDismiss(item.id)}
        aria-label="Đóng thông báo"
      >
        <X size={14} />
      </button>
    </div>
  );
}

/* ── Provider ──────────────────────────────────────────────────────────── */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const timers = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());

  const dismiss = useCallback(
    (id: string) => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
      const timer = timers.current.get(id);
      if (timer) {
        clearTimeout(timer);
        timers.current.delete(id);
      }
    },
    [],
  );

  const toast = useCallback(
    (message: string, variant: ToastVariant = "info") => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2)}`;
      setToasts((prev) => [...prev, { id, message, variant }]);

      const timer = setTimeout(() => dismiss(id), 4000);
      timers.current.set(id, timer);
    },
    [dismiss],
  );

  const success = useCallback(
    (message: string) => toast(message, "success"),
    [toast],
  );
  const error = useCallback(
    (message: string) => toast(message, "error"),
    [toast],
  );

  return (
    <ToastContext.Provider value={{ toast, success, error }}>
      {children}

      {/* Toast portal — fixed bottom-right */}
      <div
        aria-label="Thông báo"
        className="toast-stack"
      >
        {toasts.map((item) => (
          <ToastEntry key={item.id} item={item} onDismiss={dismiss} />
        ))}
      </div>
    </ToastContext.Provider>
  );
}
