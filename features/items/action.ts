"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { runAction } from "@/features/shared/action-runner";
import type { ActionResult } from "@/lib/action-result";
import { serverApi } from "@/lib/api/server";
import { createItem as createItemApi, deleteItem as deleteItemApi } from "./api";
import { itemInputSchema } from "./schema";

export type CreateItemState = (ActionResult<{ id: number }> & { values?: Record<string, string> }) | undefined;

/** ฟอร์มสร้างรายการ (useActionState) — คืนค่าที่กรอกไว้ด้วย ให้ฟอร์มไม่หายเมื่อ error */
export async function createItem(_prev: CreateItemState, formData: FormData): Promise<CreateItemState> {
  const values = { name: String(formData.get("name") ?? ""), note: String(formData.get("note") ?? "") };
  const parsed = itemInputSchema.safeParse(values);
  if (!parsed.success) {
    return { ok: false, error: "กรุณาตรวจสอบข้อมูล", fieldErrors: z.flattenError(parsed.error).fieldErrors, values };
  }

  // ชื่อซ้ำ (409) / validation ของ backend (422 + fields) → runAction แปลงเป็นข้อความ
  const result = await runAction(async () => ({ id: (await createItemApi(serverApi, parsed.data)).id }));
  if (!result.ok) return { ...result, values };
  refresh();
  return result;
}

export async function deleteItem(id: number): Promise<ActionResult> {
  const input = z.number().int().positive().safeParse(id);
  if (!input.success) return { ok: false, error: "ข้อมูลไม่ถูกต้อง" };
  // ไม่ refresh: หน้ารายละเอียดของรายการที่ถูกลบจะ 404 — client พาไปหน้ารายการเอง
  return runAction(() => deleteItemApi(serverApi, input.data));
}
