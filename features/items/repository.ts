import "server-only";
import { and, desc, eq, like, type SQL } from "drizzle-orm";
import { db, type Tx } from "@/db";
import { item, user } from "@/db/schema";
import type { ItemFilter } from "./schema";

/** รายการสำหรับหน้า list (ผู้เรียกตรวจ session มาแล้ว) */
export async function listItems(filter: ItemFilter) {
  const where: SQL[] = [];
  if (filter.q) where.push(like(item.name, `%${filter.q}%`));
  if (filter.status) where.push(eq(item.status, filter.status));

  return db
    .select({ id: item.id, name: item.name, status: item.status, updatedAt: item.updatedAt })
    .from(item)
    .where(and(...where))
    .orderBy(desc(item.updatedAt))
    .limit(100);
}
export type ItemRow = Awaited<ReturnType<typeof listItems>>[number];

export async function findItem(id: number) {
  const [row] = await db
    .select({
      id: item.id,
      name: item.name,
      note: item.note,
      status: item.status,
      createdAt: item.createdAt,
      updatedAt: item.updatedAt,
      createdBy: user.name,
    })
    .from(item)
    .innerJoin(user, eq(user.id, item.createdById))
    .where(eq(item.id, id))
    .limit(1);
  return row ?? null;
}
export type ItemDetail = NonNullable<Awaited<ReturnType<typeof findItem>>>;

/**
 * ล็อกแถวก่อนตัดสินใจจากสถานะ (FOR UPDATE) — สองคนกดพร้อมกันจะเห็นสถานะล่าสุดเสมอ
 * อยู่ใน repository เพราะทุก action ที่เปลี่ยนสถานะต้องล็อกแบบเดียวกัน
 */
export async function lockItem(tx: Tx, id: number) {
  const [row] = await tx.select({ id: item.id, status: item.status }).from(item).where(eq(item.id, id)).for("update");
  return row ?? null;
}
