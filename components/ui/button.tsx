import Link from "next/link";
import { cn } from "@/lib/cn";
import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ComponentProps } from "react";

/**
 * ปุ่มมาตรฐาน — ใช้ class ชุดเดียวกันทั้ง <button>, <Link> และลิงก์ดาวน์โหลด
 * variant: primary (สีหลัก), secondary (ขอบสีหลัก พื้นขาว), outline (ขอบเทาอ่อน), outline-dark (ขอบเข้ม — ปุ่ม "ยกเลิก" ใน dialog), dark (พื้นเข้ม), danger / outline-danger (ยืนยันการลบ)
 * size: xs h-8 (ปุ่มในแถวตาราง) · sm h-9 (หัวหน้า) · md h-10 · lg h-11 (ฟอร์ม/dialog) · xl h-12 (ปุ่มเต็มจอบนมือถือ)
 * className ทับค่าของ variant/size ได้ (tailwind-merge) เช่น className="px-8"
 */
export type ButtonVariant = "primary" | "secondary" | "outline" | "outline-dark" | "dark" | "danger" | "outline-danger";
export type ButtonSize = "xs" | "sm" | "md" | "lg" | "xl";

const VARIANT: Record<ButtonVariant, string> = {
  primary: "bg-primary font-semibold text-white active:bg-primary-dark",
  secondary: "border border-primary bg-white font-semibold text-primary active:bg-primary-soft",
  outline: "border border-line bg-white text-ink active:bg-surface-alt",
  "outline-dark": "border border-ink bg-white text-ink active:bg-surface-alt",
  dark: "bg-ink font-semibold text-white active:bg-black",
  danger: "bg-error font-semibold text-white active:bg-error-dark",
  "outline-danger": "border border-error bg-white text-error active:bg-error-soft",
};

const SIZE: Record<ButtonSize, string> = {
  xs: "h-8 gap-1 rounded-lg px-3 text-sm",
  sm: "h-9 gap-1.5 rounded-lg px-4 text-sm",
  md: "h-10 gap-2 rounded-lg px-4 text-sm",
  lg: "h-11 gap-2 rounded-xl px-5",
  xl: "h-12 gap-2 rounded-xl px-5",
};

type StyleProps = { variant?: ButtonVariant; size?: ButtonSize; className?: string };

export function buttonClass({ variant = "primary", size = "md", className = "" }: StyleProps = {}) {
  return cn(
    "inline-flex shrink-0 items-center justify-center whitespace-nowrap disabled:cursor-not-allowed disabled:opacity-50 print:hidden",
    VARIANT[variant],
    SIZE[size],
    className,
  );
}

export function Button({ variant, size, className, type = "button", ...props }: StyleProps & ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type={type} {...props} className={buttonClass({ variant, size, className })} />;
}

/** ปุ่มที่เป็นลิงก์ — download = ลิงก์ดาวน์โหลดไฟล์ (ใช้ <a download> เพราะ Link จะ prefetch/นำทางแบบ client) */
export function ButtonLink({
  variant,
  size,
  className,
  download,
  ...props
}: StyleProps & (({ download?: false } & ComponentProps<typeof Link>) | ({ download: true; href: string } & AnchorHTMLAttributes<HTMLAnchorElement>))) {
  const cls = buttonClass({ variant, size, className });
  if (download) return <a {...(props as AnchorHTMLAttributes<HTMLAnchorElement>)} download className={cls} />;
  return <Link {...(props as ComponentProps<typeof Link>)} className={cls} />;
}
