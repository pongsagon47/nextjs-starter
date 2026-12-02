import { ITEM_STATUSES, type ItemStatus } from "@/db/enums";

/** ป้ายสถานะ (badge, ตัวกรอง) */
export const ITEM_STATUS_LABEL: Record<ItemStatus, { label: string; className: string }> = {
  draft: { label: "ร่าง", className: "bg-surface text-ink-2" },
  active: { label: "ใช้งาน", className: "bg-success-soft text-success" },
  archived: { label: "เก็บถาวร", className: "bg-surface text-ink-3" },
};

/** สถานะที่เปลี่ยนไปได้จากแต่ละสถานะ — action ตรวจซ้ำบน server, UI ใช้แสดงเฉพาะปุ่มที่กดได้ */
const NEXT_STATUSES: Record<ItemStatus, ItemStatus[]> = {
  draft: ["active"],
  active: ["archived"],
  archived: ["active"],
};

export function nextStatuses(from: ItemStatus): ItemStatus[] {
  return NEXT_STATUSES[from];
}

export function canChangeStatus(from: ItemStatus, to: ItemStatus): boolean {
  return NEXT_STATUSES[from].includes(to);
}

/** ลบได้เฉพาะร่าง — ที่เคยใช้งานแล้วให้เก็บถาวรแทน */
export function canDelete(status: ItemStatus): boolean {
  return status === "draft";
}

/**
 * key ของชื่อสำหรับเช็คซ้ำ — ต้องตรงกับ generated column item.name_key ใน DB (lower(replace(name, ' ', '')))
 * ใช้เช็คชื่อซ้ำกันเองภายในไฟล์ import ก่อนถึง DB
 */
export function itemNameKey(name: string): string {
  return name.replaceAll(" ", "").toLowerCase();
}

/** หัวคอลัมน์ของไฟล์ import (CSV) — สัญญากับผู้ใช้ ต้องตรงกับ public/templates/items.csv */
export const ITEM_IMPORT_COLUMNS = { name: "ชื่อ", note: "หมายเหตุ", status: "สถานะ" } as const;

/** สถานะจากไฟล์: รับทั้งค่า (active) และป้าย (ใช้งาน) · ไม่รู้จัก → null */
export function parseItemStatus(text: string): ItemStatus | null {
  const value = text.trim().toLowerCase();
  return ITEM_STATUSES.find((s) => s === value || ITEM_STATUS_LABEL[s].label === value) ?? null;
}
