import "server-only";
import { redirect } from "next/navigation";
import { ActionError, type ActionResult } from "@/lib/action-result";
import { ApiError } from "@/lib/api/client";

/**
 * รัน fn (ที่เรียก backend) แล้วแปลงผลเป็น ActionResult
 * - ActionError / ApiError 4xx → { ok: false, error, fieldErrors? }
 * - 401 → หน้า login (session หมดและ refresh ไม่ได้)
 * - อื่นๆ (5xx, network) โยนต่อ → หน้า error
 * ไม่ต้องเรียก verifySession ก่อน: backend ตรวจ token เองทุก request
 */
export async function runAction<T extends object = object>(fn: () => Promise<T | void>): Promise<ActionResult<T>> {
  try {
    const value = await fn();
    return { ok: true, ...(value as T) };
  } catch (err) {
    if (err instanceof ActionError) return { ok: false, error: err.message };
    if (err instanceof ApiError && err.status === 401) redirect("/login");
    if (err instanceof ApiError && err.status < 500) return { ok: false, error: err.message, fieldErrors: err.fields };
    throw err;
  }
}
