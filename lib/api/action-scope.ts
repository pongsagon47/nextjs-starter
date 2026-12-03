import "server-only";
import { AsyncLocalStorage } from "node:async_hooks";

/**
 * บอก serverApi ว่ากำลังรันใน server action (ผ่าน runAction) หรือระหว่าง render หน้า
 * — 403 ตอน render → หน้า /forbidden · 403 ใน action → โยน error ให้ runAction แสดงข้อความ (ไม่เปลี่ยนหน้า)
 * ใช้ AsyncLocalStorage แทนการเดาจาก header ภายในของ Next
 */
const scope = new AsyncLocalStorage<true>();

export const runInActionScope = <T>(fn: () => Promise<T>) => scope.run(true, fn);
export const inActionScope = () => scope.getStore() === true;
