"use server";

import { eq } from "drizzle-orm";
import { refresh } from "next/cache";
import { z } from "zod";
import { item } from "@/db/schema";
import { ITEM_STATUSES, type ItemStatus } from "@/db/enums";
import { verifySession } from "@/features/auth/session";
import { runAction } from "@/features/shared/action-runner";
import { ActionError, type ActionResult } from "@/lib/action-result";
import { canChangeStatus, canDelete, ITEM_STATUS_LABEL } from "./domain";
import { lockItem } from "./repository";
import { itemInputSchema } from "./schema";
import { analyzeImport, applyImport, readImportFile, type ImportPlan, type ParsedImportRow } from "./service";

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

// ---------- import CSV: action แค่ตรวจ session + อ่านไฟล์ แล้วให้ service ตัดสิน (preview กับ confirm ใช้โค้ดเดียวกัน) ----------

/** ต่ำกว่า bodySizeLimit ของ Server Action (ค่าเริ่มต้น 1MB — ปรับได้ใน next.config.ts) */
const MAX_FILE_BYTES = 512 * 1024;

/** อ่านไฟล์จาก form นอก transaction — ไม่ export (ทุก export ของไฟล์ "use server" คือ endpoint) */
async function readUpload(formData: FormData): Promise<{ rows: ParsedImportRow[] } | { error: string }> {
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) return { error: "กรุณาเลือกไฟล์" };
  if (!file.name.toLowerCase().endsWith(".csv")) return { error: "รองรับเฉพาะไฟล์ .csv" };
  if (file.size > MAX_FILE_BYTES) return { error: "ไฟล์ใหญ่เกิน 512 KB" };
  try {
    return { rows: readImportFile(await file.text()) };
  } catch (err) {
    if (err instanceof ActionError) return { error: err.message };
    throw err;
  }
}

/** ตรวจไฟล์เทียบกับ DB โดยไม่เขียน — แสดงผลรายแถวก่อนผู้ใช้ยืนยัน */
export async function previewImport(formData: FormData): Promise<ActionResult<{ plan: ImportPlan }>> {
  await verifySession(); // ก่อนอ่านไฟล์ — ไม่ให้คนที่ไม่ได้ login ใช้ server แยกไฟล์
  const upload = await readUpload(formData);
  if ("error" in upload) return { ok: false, error: upload.error };
  return runAction(async ({ tx }) => ({ plan: await analyzeImport(tx, upload.rows, { lock: false }) }));
}

/** ยืนยัน: รับไฟล์เดิมอีกครั้ง (ไม่เก็บอะไรไว้ระหว่างสองขั้น) แล้วตรวจซ้ำแบบล็อกแถวก่อนเขียน */
export async function commitImport(formData: FormData): Promise<ActionResult<{ created: number; updated: number }>> {
  await verifySession();
  const upload = await readUpload(formData);
  if ("error" in upload) return { ok: false, error: upload.error };

  const result = await runAction(async ({ tx, userId }) => {
    const plan = await analyzeImport(tx, upload.rows, { lock: true });
    if (plan.hasErrors) throw new ActionError("ข้อมูลเปลี่ยนไประหว่างตรวจสอบ หรือไฟล์มีแถวที่ผิด — กรุณาตรวจสอบใหม่");
    return applyImport(tx, plan, userId);
  });
  if (result.ok) refresh();
  return result;
}
