import { mysqlTable, uniqueIndex, varchar } from "drizzle-orm/mysql-core";
import { id, timestamps } from "./_columns";

export const user = mysqlTable(
  "user",
  {
    id: id(),
    username: varchar({ length: 100 }).notNull(),
    name: varchar({ length: 200 }).notNull(),
    /** scrypt — ดู lib/auth/password.ts */
    passwordHash: varchar({ length: 255 }).notNull(),
    ...timestamps(),
  },
  (t) => [uniqueIndex("uq_user_username").on(t.username)],
);
