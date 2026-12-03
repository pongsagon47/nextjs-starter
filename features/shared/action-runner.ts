import "server-only";
import { redirect, unstable_rethrow } from "next/navigation";
import { ActionError, type ActionResult } from "@/lib/action-result";
import { ApiError } from "@/lib/api/client";

/**
 * รัน fn (ที่เรียก backend) แล้วแปลงผลเป็น ActionResult
 * - ActionError / ApiError 4xx (403 ไม่มีสิทธิ์, 409, 422 …) → { ok: false, error, fieldErrors? }
 * - 401 → หน้า login (serverApi ทำให้แล้ว · ที่นี่กันกรณีใช้ client อื่น)
 * - อื่นๆ (5xx, network, bug) → log ที่ server + ข้อความกลาง (ฟอร์ม/ปุ่มไม่ควรทำให้ทั้งหน้ากลายเป็นหน้า error)
 * ไม่ต้องเรียก verifySession ก่อน: backend ตรวจ token และสิทธิ์เองทุก request
 */
export async function runAction<T extends object = object>(fn: () => Promise<T | void>): Promise<ActionResult<T>> {
  try {
    const value = await fn();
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
