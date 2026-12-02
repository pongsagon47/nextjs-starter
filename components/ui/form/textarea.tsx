import type { TextareaHTMLAttributes } from "react";
import { cn } from "@/lib/cn";
import { FIELD_BASE } from "./field-styles";

/** ช่องข้อความหลายบรรทัด — สไตล์เดียวกับ Input (readOnly = พื้นเทา) */
export function Textarea({ invalid, className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement> & { invalid?: boolean }) {
  return (
    <textarea
      rows={3}
      {...props}
      aria-invalid={invalid || props["aria-invalid"] || undefined}
      className={cn(FIELD_BASE, "rounded-xl p-3 read-only:bg-surface-alt", className)}
    />
  );
}
