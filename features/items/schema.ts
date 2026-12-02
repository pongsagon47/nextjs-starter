import { z } from "zod";
import { ITEM_STATUSES } from "./domain";

/** ฟอร์มสร้างรายการ — ใช้ทั้งฝั่ง form และ action (ตรวจก่อนส่ง backend ซึ่งตรวจซ้ำอีกชั้น) */
export const itemInputSchema = z.object({
  name: z.string().trim().min(1, "กรุณาระบุชื่อ").max(200, "ชื่อยาวเกิน 200 ตัวอักษร"),
  note: z
    .string()
    .trim()
    .max(500, "หมายเหตุยาวเกิน 500 ตัวอักษร")
    .transform((v) => v || null),
});
export type ItemInput = z.infer<typeof itemInputSchema>;

/** ตัวกรองหน้ารายการ (จาก searchParams) — ค่าที่ไม่ถูกต้องถูกตัดทิ้ง ไม่ error */
export const itemFilterSchema = z.object({
  q: z.string().trim().max(100).catch(""),
  status: z.enum(ITEM_STATUSES).optional().catch(undefined),
});
