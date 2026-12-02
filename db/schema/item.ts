import { sql } from "drizzle-orm";
import { foreignKey, index, mysqlEnum, mysqlTable, uniqueIndex, varchar } from "drizzle-orm/mysql-core";
import { ITEM_STATUSES } from "../enums";
import { fkInt, id, timestamps } from "./_columns";
import { user } from "./user";

/** ตัวอย่าง feature: รายการที่ผู้ใช้สร้าง มีสถานะ draft → active → archived (กฎอยู่ใน features/items/domain.ts) */
export const item = mysqlTable(
  "item",
  {
    id: id(),
    name: varchar({ length: 200 }).notNull(),
    /** generated: ตัดช่องว่าง + ตัวพิมพ์เล็ก → UNIQUE กันชื่อซ้ำที่ระดับ DB ("Item 1" = "item1") */
    nameKey: varchar({ length: 200 }).generatedAlwaysAs(sql`lower(replace(name, ' ', ''))`, { mode: "stored" }),
    note: varchar({ length: 500 }),
    status: mysqlEnum(ITEM_STATUSES).notNull().default("draft"),
    createdById: fkInt().notNull(),
    ...timestamps(),
  },
  (t) => [
    uniqueIndex("uq_item_name_key").on(t.nameKey),
    index("ix_item_status").on(t.status),
    foreignKey({ name: "fk_item_created_by", columns: [t.createdById], foreignColumns: [user.id] }),
  ],
);
