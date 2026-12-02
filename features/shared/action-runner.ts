import "server-only";
import { db, type Tx } from "@/db";
import { verifySession } from "@/features/auth/session";
import { ActionError, type ActionResult } from "@/lib/action-result";

export type ActionContext = { tx: Tx; userId: number };

/** แปลง error ที่ตั้งใจแสดงผู้ใช้เป็นผลลัพธ์ — error อื่นโยนต่อ (หน้า error) */
function failure(err: unknown): { ok: false; error: string } {
  if (err instanceof ActionError) return { ok: false, error: err.message };
  // UNIQUE ใน DB (เช่น uq_item_name_key) ชนกัน
  if ((err as { cause?: { code?: string } })?.cause?.code === "ER_DUP_ENTRY") return { ok: false, error: "ข้อมูลซ้ำกับที่มีอยู่" };
  throw err;
}

/**
 * ตรวจ session แล้วรัน fn ใน transaction เดียว — ใช้ใน action ที่เขียนข้อมูล
 * fn คืน object ที่จะรวมเข้าผลสำเร็จ (เช่น { id }) หรือไม่คืนอะไร · โยน ActionError เพื่อ rollback + แสดงข้อความ
 */
export async function runAction<T extends object = object>(fn: (ctx: ActionContext) => Promise<T | void>): Promise<ActionResult<T>> {
  const { userId } = await verifySession();
  try {
    const value = await db.transaction((tx) => fn({ tx, userId }));
    return { ok: true, ...(value as T) };
  } catch (err) {
    return failure(err);
  }
}
