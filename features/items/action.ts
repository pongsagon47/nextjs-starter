"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { runAction, type ActionResult } from "@/lib/action-runner";
import { serverApi } from "@/lib/api/server";
import { changeItemStatus as changeItemStatusApi, createItem as createItemApi, deleteItem as deleteItemApi } from "./api";
import { ITEM_STATUSES, type ItemStatus } from "./domain";
import { itemInputSchema } from "./schema";

/**
 * การเขียนทั้งหมดของ items — ไฟล์ "use server": ทุก export คือ endpoint ที่ browser เรียกได้
 * จึงมีแต่การเขียน (ตรวจ input ด้วย zod) · การอ่านอยู่ใน api.ts ซึ่งหน้าเรียกตรงบน server
 */

export type CreateItemState = (ActionResult<{ id: number }> & { values?: Record<string, string> }) | undefined;

/** ฟอร์มสร้างรายการ (useActionState) — คืนค่าที่กรอกไว้ด้วย ให้ฟอร์มไม่หายเมื่อ error */
export async function createItem(_prev: CreateItemState, formData: FormData): Promise<CreateItemState> {
  const values = { name: String(formData.get("name") ?? ""), note: String(formData.get("note") ?? "") };
  const parsed = itemInputSchema.safeParse(values);
  if (!parsed.success) {
    return { ok: false, error: "กรุณาตรวจสอบข้อมูล", fieldErrors: z.flattenError(parsed.error).fieldErrors, values };
  }

  // ชื่อซ้ำ (409) / validation ของ backend (422 + fields) / ไม่มีสิทธิ์ (403) → runAction แปลงเป็นข้อความ
  const result = await runAction(async () => ({ id: (await createItemApi(serverApi, parsed.data)).id }));
  if (!result.ok) return { ...result, values };
  refresh();
  return result;
}

const idSchema = z.number().int().positive();

export async function changeItemStatus(id: number, status: ItemStatus): Promise<ActionResult> {
  const input = z.object({ id: idSchema, status: z.enum(ITEM_STATUSES) }).safeParse({ id, status });
  if (!input.success) return { ok: false, error: "ข้อมูลไม่ถูกต้อง" };
  const result = await runAction(() => changeItemStatusApi(serverApi, input.data.id, input.data.status).then(() => undefined));
  if (result.ok) refresh();
  return result;
}

export async function deleteItem(id: number): Promise<ActionResult> {
  const input = idSchema.safeParse(id);
  if (!input.success) return { ok: false, error: "ข้อมูลไม่ถูกต้อง" };
  // ไม่ refresh: หน้ารายละเอียดของรายการที่ถูกลบจะ 404 — client พาไปหน้ารายการเอง
  return runAction(() => deleteItemApi(serverApi, input.data));
}
