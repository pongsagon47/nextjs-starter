import { twMerge } from "tailwind-merge";

/** รวม class (ข้ามค่าว่าง) — class ที่มาทีหลังชนะเมื่อชนกัน เช่น cn("px-5", "px-8") → "px-8" */
export function cn(...classes: (string | false | null | undefined)[]) {
  return twMerge(classes.filter(Boolean).join(" "));
}
