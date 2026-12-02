import type { SelectHTMLAttributes } from "react";
import { cn } from "@/lib/cn";
import { FIELD_BASE, FIELD_HEIGHT, type FieldSize } from "./field-styles";

type SelectProps = Omit<SelectHTMLAttributes<HTMLSelectElement>, "size"> & {
  size?: FieldSize;
  invalid?: boolean;
  /** class ของกล่องครอบ (ความกว้าง/flex) */
  className?: string;
};

/**
 * select มาตรฐาน: ซ่อนลูกศรของ browser (ซึ่งชิดขอบขวาเกินไป) แล้ววางไอคอนเองห่างขอบ 12px ตามดีไซน์
 * ความกว้างตาม className ของกล่องครอบ, ตัว select เต็มกล่องเสมอ
 */
export function Select({ size = "lg", invalid, className = "", children, ...props }: SelectProps) {
  return (
    <div className={cn("relative", className)}>
      <select
        {...props}
        aria-invalid={invalid || props["aria-invalid"] || undefined}
        className={`${FIELD_BASE} ${FIELD_HEIGHT[size]} appearance-none pr-10 pl-3`}
      >
        {children}
      </select>
      <svg
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        aria-hidden
        className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-ink-2"
      >
        <path d="M6 9l6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </div>
  );
}
