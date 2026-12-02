import type { ItemStatus } from "@/db/enums";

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

