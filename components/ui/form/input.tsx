import type { InputHTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/cn";
import { FIELD_BASE, FIELD_HEIGHT, type FieldSize } from "./field-styles";

type InputProps = Omit<InputHTMLAttributes<HTMLInputElement>, "size"> & {
  size?: FieldSize;
  /** true = ขอบแดง (aria-invalid) */
  invalid?: boolean;
  /** ไอคอนชิดขวาในช่อง เช่น แว่นขยาย (ไม่รับคลิก) */
  endIcon?: ReactNode;
  /** class ของกล่องครอบ (ความกว้าง/flex) */
  className?: string;
};

/** ช่องกรอกข้อความมาตรฐาน — ความกว้างตาม className ของกล่องครอบ, ตัวช่องเต็มกล่องเสมอ */
export function Input({ size = "lg", invalid, endIcon, className = "", ...props }: InputProps) {
  return (
    <div className={cn("relative", className)}>
      <input
        {...props}
        aria-invalid={invalid || props["aria-invalid"] || undefined}
        className={`${FIELD_BASE} ${FIELD_HEIGHT[size]} read-only:bg-surface-alt ${endIcon ? "pr-10 pl-3" : "pr-3 pl-3"}`}
      />
      {endIcon && (
        <span className="pointer-events-none absolute top-1/2 right-3 flex -translate-y-1/2 text-ink-2" aria-hidden>
          {endIcon}
        </span>
      )}
    </div>
  );
}
