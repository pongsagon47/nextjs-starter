/**
 * ค่า enum ที่ทั้งตาราง DB และโค้ดโดเมน/หน้าจอใช้ (single source of truth)
 * ไฟล์นี้ต้องไม่ import drizzle หรืออะไรที่รันเฉพาะ server — client component import ได้โดยไม่ลากนิยามตารางไป browser
 */

export const ITEM_STATUSES = ["draft", "active", "archived"] as const;
export type ItemStatus = (typeof ITEM_STATUSES)[number];
