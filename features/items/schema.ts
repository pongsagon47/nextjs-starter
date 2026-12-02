import { z } from "zod";
import { ITEM_STATUSES } from "@/db/enums";
import { parseItemStatus } from "./domain";

/** ฟอร์มสร้างรายการ — ใช้ทั้งฝั่ง form (แสดง error ทันที) และ action (ตรวจซ้ำบน server) */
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
export type ItemFilter = z.infer<typeof itemFilterSchema>;

/**
 * 1 แถวในไฟล์ import — ใช้กฎเดียวกับฟอร์ม (itemInputSchema) + สถานะ (ว่าง = ไม่ระบุ)
 */
export const itemImportRowSchema = itemInputSchema.extend({
  status: z
    .string()
    .trim()
    .transform((value, ctx) => {
      if (!value) return null;
      const status = parseItemStatus(value);
      if (!status) ctx.addIssue({ code: "custom", message: `สถานะ "${value}" ไม่ถูกต้อง` });
      return status;
    }),
});
