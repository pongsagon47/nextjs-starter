/**
 * สไตล์กลางของช่องกรอก (Input / Select) — ให้ทุกหน้าหน้าตาเดียวกัน
 * size: lg = h-11 (ฟอร์ม/ตัวกรองหลัก), md = h-10, sm = h-9 (ในตาราง)
 * ไม่ใส่ขนาดตัวอักษร: ใช้ตามข้อความรอบข้าง (ส่วนใหญ่ text-sm จาก label)
 */
export type FieldSize = "sm" | "md" | "lg";

export const FIELD_HEIGHT: Record<FieldSize, string> = {
  sm: "h-9 rounded-lg",
  md: "h-10 rounded-xl",
  lg: "h-11 rounded-xl",
};

export const FIELD_BASE =
  "w-full border border-line bg-white font-normal outline-none placeholder:text-ink-3 focus:border-ink-2 " +
  "aria-invalid:border-error disabled:bg-surface-alt disabled:text-ink-2";
