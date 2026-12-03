/**
 * รหัสสิทธิ์ทั้งหมด — ต้องตรงกับ backend (ดู ROLE_PERMISSIONS ใน scripts/mock-api.mjs)
 * ใช้ผ่านค่าคงที่นี้เท่านั้น (ไม่พิมพ์ string เอง) — พิมพ์ผิด TypeScript จับได้ และค้นได้ว่าใช้ที่ไหน
 */
export const PERMISSIONS = {
  items: { view: "items.view", edit: "items.edit", delete: "items.delete" },
} as const;

type ValueOf<T> = T[keyof T];
export type Permission = ValueOf<{ [K in keyof typeof PERMISSIONS]: ValueOf<(typeof PERMISSIONS)[K]> }>;

/** ใช้ได้ทั้ง server และ client — สำหรับซ่อน/แสดงเมนูและปุ่ม (UX) · backend เป็นผู้ตัดสินจริง */
export function can(permissions: readonly string[], code: Permission): boolean {
  return permissions.includes(code);
}
