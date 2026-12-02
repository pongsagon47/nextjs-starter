"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";

const DURATION_MS = 3000;

type Toast = { text: string; ok: boolean };
type Show = (text: string, ok?: boolean) => void;

/**
 * toast ที่หายเองตามเวลา — `show(text, ok?)` แล้ว render `element` ไว้ในหน้า
 * ถ้า component อาจหายไปหลังบันทึก (แถวที่ถูกลบ, เปลี่ยนหน้า) ใช้ `useToastHost()` ของ ToastProvider แทน
 */
export function useToast() {
  const [toast, setToast] = useState<Toast | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const show = useCallback<Show>((text, ok = true) => {
    clearTimeout(timer.current);
    setToast({ text, ok });
    timer.current = setTimeout(() => setToast(null), DURATION_MS);
  }, []);

  useEffect(() => () => clearTimeout(timer.current), []);

  return { show, element: toast && <ToastView toast={toast} /> };
}

const ToastContext = createContext<Show | null>(null);

/** วาง toast ไว้ระดับ layout — ข้อความยังแสดงอยู่หลัง component ที่เรียก unmount */
export function ToastProvider({ children }: { children: ReactNode }) {
  const { show, element } = useToast();
  return (
    <ToastContext value={show}>
      {children}
      {element}
    </ToastContext>
  );
}

/** `show(text, ok?)` ของ ToastProvider ที่ครอบอยู่ */
export function useToastHost(): Show {
  const show = useContext(ToastContext);
  if (!show) throw new Error("useToastHost must be used inside <ToastProvider>");
  return show;
}

function ToastView({ toast }: { toast: Toast }) {
  return (
    <div
      role="status"
      className="fixed top-4 right-4 left-4 z-50 mx-auto flex max-w-sm items-center gap-3 rounded-xl border border-line bg-white px-4 py-3 text-sm shadow-lg sm:left-auto"
    >
      <span className={`flex size-6 shrink-0 items-center justify-center rounded-full text-white ${toast.ok ? "bg-success" : "bg-error"}`}>
        {toast.ok ? "✓" : "!"}
      </span>
      <span className={toast.ok ? "text-success" : "text-error"}>{toast.text}</span>
    </div>
  );
}
