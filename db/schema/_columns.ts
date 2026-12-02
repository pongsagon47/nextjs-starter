import { sql } from "drizzle-orm";
import { datetime, int } from "drizzle-orm/mysql-core";

/** PK: INT UNSIGNED AUTO_INCREMENT */
export const id = () => int({ unsigned: true }).autoincrement().primaryKey();

/** FK column: INT UNSIGNED */
export const fkInt = () => int({ unsigned: true });

export const datetime3 = () => datetime({ mode: "date", fsp: 3 });

/**
 * updated_at อัปเดตจากฝั่ง ORM ทุกครั้งที่ update ผ่าน Drizzle — raw SQL ต้องตั้งค่าเอง
 * (drizzle-kit สร้าง `ON UPDATE CURRENT_TIMESTAMP` แบบไม่มี fsp ซึ่ง MySQL ไม่ยอมรับกับ DATETIME(3))
 */
export const timestamps = () => ({
  createdAt: datetime3().notNull().default(sql`CURRENT_TIMESTAMP(3)`),
  updatedAt: datetime3()
    .notNull()
    .default(sql`CURRENT_TIMESTAMP(3)`)
    .$onUpdate(() => new Date()),
});
