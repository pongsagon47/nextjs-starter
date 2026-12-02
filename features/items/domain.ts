/** สถานะของรายการ — ต้องตรงกับ backend (ดู scripts/mock-api.mjs) */
export const ITEM_STATUSES = ["draft", "active", "archived"] as const;
export type ItemStatus = (typeof ITEM_STATUSES)[number];

/** type ที่ UI ใช้ (เขียนเอง ไม่ใช่รูปแบบดิบของ API — api.ts แปลงให้) */
export type Item = { id: number; name: string; status: ItemStatus; updatedAt: Date };
export type ItemDetail = Item & { note: string | null; createdAt: Date; createdBy: string };
export type ItemFilter = { q: string; status?: ItemStatus };

/** query key ของ TanStack Query — hook และ server prefetch ต้องใช้ key เดียวกัน */
export const itemKeys = {
  all: ["items"] as const,
  list: (filter: ItemFilter) => ["items", "list", filter] as const,
};

/** ป้ายสถานะ (badge, ตัวกรอง) */
export const ITEM_STATUS_LABEL: Record<ItemStatus, { label: string; className: string }> = {
  draft: { label: "ร่าง", className: "bg-surface text-ink-2" },
  active: { label: "ใช้งาน", className: "bg-success-soft text-success" },
  archived: { label: "เก็บถาวร", className: "bg-surface text-ink-3" },
};

/**
 * สถานะที่เปลี่ยนไปได้ — ใช้แสดงเฉพาะปุ่มที่กดได้ · backend เป็นผู้ตัดสินจริง (ตอบ 409 ถ้าไม่อนุญาต)
 * ต้องตรงกับกฎของ backend
 */
const NEXT_STATUSES: Record<ItemStatus, ItemStatus[]> = {
  draft: ["active"],
  active: ["archived"],
  archived: ["active"],
};

export function nextStatuses(from: ItemStatus): ItemStatus[] {
  return NEXT_STATUSES[from];
}

/** ลบได้เฉพาะร่าง (ใช้ซ่อนปุ่ม — backend ตรวจซ้ำ) */
export function canDelete(status: ItemStatus): boolean {
  return status === "draft";
}
