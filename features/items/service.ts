import "server-only";
import { eq, inArray } from "drizzle-orm";
import type { Tx } from "@/db";
import type { ItemStatus } from "@/db/enums";
import { item } from "@/db/schema";
import { ActionError } from "@/lib/action-result";
import { parseCsv } from "@/lib/csv";
import { canChangeStatus, ITEM_IMPORT_COLUMNS, ITEM_STATUS_LABEL, itemNameKey } from "./domain";
import { itemImportRowSchema } from "./schema";

/**
 * นำเข้ารายการจาก CSV — workflow หลายขั้นที่ 2 entry point ใช้ร่วมกัน (previewImport / commitImport ใน action.ts)
 * จึงอยู่ใน service: preview กับ confirm ต้องตัดสินด้วยโค้ดชุดเดียวกัน
 *
 * 1. readImportFile  — แยกไฟล์ + ตรวจรายแถว (ไม่แตะ DB → เรียกนอก transaction)
 * 2. analyzeImport   — เทียบกับ DB ว่าแต่ละแถวจะ สร้าง / แก้ไข / ไม่เปลี่ยน / ผิด (confirm ส่ง lock: true)
 * 3. applyImport     — เขียนตามแผน (เรียกเมื่อไม่มีแถวผิดเท่านั้น)
 *
 * กติกา: จับคู่กับรายการเดิมด้วยชื่อ (ไม่สนช่องว่าง/ตัวพิมพ์) · หมายเหตุในไฟล์ = ค่าใหม่ทั้งช่อง (ว่าง = ลบ)
 * · สถานะว่าง = สร้างเป็นร่าง / ไม่เปลี่ยนของเดิม · เปลี่ยนสถานะต้องผ่านกฎเดียวกับปุ่มในหน้ารายละเอียด
 */

const MAX_ROWS = 1000;

type ImportInput = { name: string; note: string | null; status: ItemStatus | null };
/** แถวที่อ่านจากไฟล์ — row = ลำดับแถวแบบใน Excel (หัวตาราง = 1) */
export type ParsedImportRow = { row: number; name: string } & ({ input: ImportInput } | { error: string });

export type ImportPlanRow = { row: number; name: string } & (
  | { kind: "create"; note: string | null; status: ItemStatus }
  | { kind: "update"; id: number; note: string | null; status: ItemStatus; changes: string[] }
  | { kind: "unchanged"; id: number }
  | { kind: "error"; message: string }
);
export type ImportPlan = { rows: ImportPlanRow[]; hasErrors: boolean };

/** แยกไฟล์ — ไฟล์ใช้ไม่ได้ทั้งไฟล์ (ว่าง, หัวคอลัมน์ผิด, เกินจำนวน) → ActionError · ข้อมูลผิดรายแถว → error ของแถวนั้น */
export function readImportFile(text: string): ParsedImportRow[] {
  const [header, ...records] = parseCsv(text);
  if (!header) throw new ActionError("ไฟล์ว่าง");

  const index = Object.fromEntries(
    Object.entries(ITEM_IMPORT_COLUMNS).map(([key, label]) => [key, header.findIndex((h) => h.trim() === label)]),
  ) as Record<keyof typeof ITEM_IMPORT_COLUMNS, number>;
  if (index.name < 0) throw new ActionError(`ไม่พบคอลัมน์ "${ITEM_IMPORT_COLUMNS.name}" — ใช้ไฟล์ตัวอย่างเป็นต้นแบบ`);
  if (records.length === 0) throw new ActionError("ไฟล์ไม่มีข้อมูล");
  if (records.length > MAX_ROWS) throw new ActionError(`นำเข้าได้ครั้งละไม่เกิน ${MAX_ROWS} แถว`);

  const cell = (record: string[], i: number) => (i < 0 ? "" : (record[i] ?? ""));
  return records.map((record, i) => {
    const row = i + 2;
    const parsed = itemImportRowSchema.safeParse({
      name: cell(record, index.name),
      note: cell(record, index.note),
      status: cell(record, index.status),
    });
    const name = cell(record, index.name).trim();
    if (!parsed.success) return { row, name, error: parsed.error.issues.map((issue) => issue.message).join(", ") };
    return { row, name, input: parsed.data };
  });
}

/**
 * ตัดสินทีละแถวเทียบกับ DB — ไม่เขียนอะไร
 * lock: true (ตอน confirm) ล็อกรายการเดิมที่ตรงชื่อ (FOR UPDATE) ให้ผลตรงกับตอนเขียนจริง แม้มีคนแก้พร้อมกัน
 */
export async function analyzeImport(tx: Tx, rows: ParsedImportRow[], { lock }: { lock: boolean }): Promise<ImportPlan> {
  const keys = [...new Set(rows.flatMap((r) => ("input" in r ? [itemNameKey(r.input.name)] : [])))];
  const query = tx
    .select({ id: item.id, nameKey: item.nameKey, note: item.note, status: item.status })
    .from(item)
    .where(inArray(item.nameKey, keys.length > 0 ? keys : [""]));
  const existing = await (lock ? query.for("update") : query);
  // collation ของ MySQL ไม่สนตัวพิมพ์ → normalize ฝั่งนี้ให้ตรงกันก่อนจับคู่
  const byKey = new Map(existing.map((e) => [itemNameKey(e.nameKey ?? ""), e]));

  const firstRowOfKey = new Map<string, number>();
  const plan = rows.map((r): ImportPlanRow => {
    const base = { row: r.row, name: r.name };
    if ("error" in r) return { ...base, kind: "error", message: r.error };

    const key = itemNameKey(r.input.name);
    const first = firstRowOfKey.get(key);
    if (first) return { ...base, kind: "error", message: `ชื่อซ้ำกับแถวที่ ${first}` };
    firstRowOfKey.set(key, r.row);

    const current = byKey.get(key);
    if (!current) return { ...base, kind: "create", note: r.input.note, status: r.input.status ?? "draft" };

    const status = r.input.status ?? current.status;
    if (status !== current.status && !canChangeStatus(current.status, status)) {
      const from = ITEM_STATUS_LABEL[current.status].label;
      return { ...base, kind: "error", message: `เปลี่ยนสถานะจาก "${from}" เป็น "${ITEM_STATUS_LABEL[status].label}" ไม่ได้` };
    }
    const changes = [
      ...(r.input.note !== current.note ? ["หมายเหตุ"] : []),
      ...(status !== current.status ? [`สถานะ → ${ITEM_STATUS_LABEL[status].label}`] : []),
    ];
    if (changes.length === 0) return { ...base, kind: "unchanged", id: current.id };
    return { ...base, kind: "update", id: current.id, note: r.input.note, status, changes };
  });

  return { rows: plan, hasErrors: plan.some((r) => r.kind === "error") };
}

/** เขียนตามแผน — ผู้เรียกต้องตรวจ hasErrors ก่อน และใช้ tx เดียวกับ analyzeImport (lock: true) */
export async function applyImport(tx: Tx, plan: ImportPlan, userId: number) {
  const creates = plan.rows.flatMap((r) => (r.kind === "create" ? [r] : []));
  const updates = plan.rows.flatMap((r) => (r.kind === "update" ? [r] : []));

  if (creates.length > 0) {
    await tx.insert(item).values(creates.map((r) => ({ name: r.name, note: r.note, status: r.status, createdById: userId })));
  }
  for (const r of updates) {
    await tx.update(item).set({ note: r.note, status: r.status }).where(eq(item.id, r.id));
  }
  return { created: creates.length, updated: updates.length };
}
