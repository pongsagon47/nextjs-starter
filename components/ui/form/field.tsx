import type { ReactNode } from "react";

/**
 * ป้ายชื่อ + ช่องกรอก (+ ข้อความ error) — ใช้กับ Input / Select / DatePicker
 * ใช้ <label> ครอบเพื่อให้คลิกป้ายแล้วโฟกัสช่องได้ · ถ้าข้างในมีหลายช่อง/ปุ่ม ให้ใส่ as="div"
 */
export function Field({
  label,
  required,
  error,
  hint,
  as: Tag = "label",
  className = "",
  children,
}: {
  label: ReactNode;
  required?: boolean;
  error?: string;
  hint?: ReactNode;
  as?: "label" | "div";
  className?: string;
  children: ReactNode;
}) {
  return (
    <Tag className={`flex flex-col gap-1 text-sm ${className}`}>
      <span>
        {label}
        {required && <span className="text-error"> *</span>}
      </span>
      {children}
      {hint && !error && <span className="text-xs text-ink-2">{hint}</span>}
      {error && <span className="text-error">{error}</span>}
    </Tag>
  );
}
