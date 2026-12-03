import "server-only";
import { redirect, unstable_rethrow } from "next/navigation";
import { runInActionScope } from "./api/action-scope";
import { ApiError } from "./api/client";

/** ข้อผิดพลาดที่ตั้งใจแสดงให้ผู้ใช้เห็น (ตรวจฝั่งเราเองก่อนเรียก API) — runAction แปลงเป็น { ok: false, error } */
export class ActionError extends Error {}

/**
 * ผลของ server action: สำเร็จ (+ ข้อมูลเพิ่มตาม T) หรือข้อความ error
 * fieldErrors = error รายช่อง จาก zod (z.flattenError) หรือจาก backend (ApiError.fields)
 * client component import ได้แบบ type-only (`import type`)
 */
export type ActionResult<T extends object = object> =
  | ({ ok: true } & T)
  | { ok: false; error: string; fieldErrors?: Record<string, string[] | undefined> };

/**
 * รัน fn (ที่เรียก backend) แล้วแปลงผลเป็น ActionResult — ทุก action ที่เขียนข้อมูลใช้ตัวนี้
 * - ActionError / ApiError 4xx (403 ไม่มีสิทธิ์, 409, 422 …) → { ok: false, error, fieldErrors? }
 * - 401 → หน้า login (serverApi ทำให้แล้ว · ที่นี่กันกรณีใช้ client อื่น)
 * - อื่นๆ (5xx, network, bug) → log ที่ server + ข้อความกลาง (ฟอร์ม/ปุ่มไม่ควรทำให้ทั้งหน้ากลายเป็นหน้า error)
 * รันใน action scope → serverApi รู้ว่า 403 ที่นี่ต้องเป็นข้อความ ไม่ใช่ redirect ไป /forbidden
 * ไม่ต้องเรียก verifySession ก่อน: backend ตรวจ token และสิทธิ์เองทุก request
 */
export async function runAction<T extends object = object>(fn: () => Promise<T | void>): Promise<ActionResult<T>> {
  try {
    const value = await runInActionScope(fn);
    return { ok: true, ...(value as T) };
  } catch (err) {
    if (err instanceof ActionError) return { ok: false, error: err.message };
    if (err instanceof ApiError && err.status === 401) redirect("/login");
    if (err instanceof ApiError && err.status < 500) return { ok: false, error: err.message, fieldErrors: err.fields };
    unstable_rethrow(err); // redirect / notFound ของ Next ต้องผ่านไป
    console.error("[action]", err);
    return { ok: false, error: "ระบบขัดข้อง กรุณาลองใหม่อีกครั้ง" };
  }
}
