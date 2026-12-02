"use server";

import { eq } from "drizzle-orm";
import { refresh } from "next/cache";
import { z } from "zod";
import { item } from "@/db/schema";
import { ITEM_STATUSES, type ItemStatus } from "@/db/enums";
import { runAction } from "@/features/shared/action-runner";
import { ActionError, type ActionResult } from "@/lib/action-result";
import { canChangeStatus, canDelete, ITEM_STATUS_LABEL } from "./domain";
import { lockItem } from "./repository";
import { itemInputSchema } from "./schema";

export type CreateItemState = (ActionResult<{ id: number }> & { values?: Record<string, string> }) | undefined;

/** ใช้กับ useActionState — คืนค่าที่กรอกไว้ด้วย ให้ฟอร์มไม่หายเมื่อ error */
export async function createItem(_prev: CreateItemState, formData: FormData): Promise<CreateItemState> {
  const values = { name: String(formData.get("name") ?? ""), note: String(formData.get("note") ?? "") };
  const parsed = itemInputSchema.safeParse(values);
  if (!parsed.success) {
    return { ok: false, error: "กรุณาตรวจสอบข้อมูล", fieldErrors: z.flattenError(parsed.error).fieldErrors, values };
  }

  // insert เดียว → เขียนตรงใน action ได้ (ไม่ต้องมี repository) · ชื่อซ้ำ → UNIQUE ใน DB → runAction แปลงเป็นข้อความ
  const result = await runAction(async ({ tx, userId }) => {
    const [{ id }] = await tx
      .insert(item)
      .values({ ...parsed.data, createdById: userId })
      .$returningId();
    return { id };
  });
  if (!result.ok) return { ...result, values };

  refresh();
  return result;
}

const idSchema = z.number().int().positive();
const statusSchema = z.enum(ITEM_STATUSES);

export async function changeItemStatus(id: number, to: ItemStatus): Promise<ActionResult> {
  // ค่าจาก client เชื่อไม่ได้ แม้เป็น argument ที่มี type
  const input = z.object({ id: idSchema, to: statusSchema }).safeParse({ id, to });
  if (!input.success) return { ok: false, error: "ข้อมูลไม่ถูกต้อง" };

  const result = await runAction(async ({ tx }) => {
    const row = await lockItem(tx, input.data.id);
    if (!row) throw new ActionError("ไม่พบรายการ");
    if (!canChangeStatus(row.status, input.data.to)) {
      throw new ActionError(`เปลี่ยนจาก "${ITEM_STATUS_LABEL[row.status].label}" เป็น "${ITEM_STATUS_LABEL[input.data.to].label}" ไม่ได้`);
    }
    await tx.update(item).set({ status: input.data.to }).where(eq(item.id, row.id));
  });
  if (result.ok) refresh();
  return result;
}

export async function deleteItem(id: number): Promise<ActionResult> {
  const input = idSchema.safeParse(id);
  if (!input.success) return { ok: false, error: "ข้อมูลไม่ถูกต้อง" };

  const result = await runAction(async ({ tx }) => {
    const row = await lockItem(tx, input.data);
    if (!row) throw new ActionError("ไม่พบรายการ");
    if (!canDelete(row.status)) throw new ActionError("ลบได้เฉพาะรายการที่เป็นร่าง");
    await tx.delete(item).where(eq(item.id, row.id));
  });
  // ไม่ refresh: หน้ารายละเอียดของรายการที่ถูกลบจะ 404 — client พาไปหน้ารายการเอง
  return result;
}

