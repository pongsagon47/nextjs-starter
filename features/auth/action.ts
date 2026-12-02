"use server";

import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { user } from "@/db/schema";
import { createSessionCookie, deleteSessionCookie } from "@/lib/auth/session-cookie";
import { verifyPassword } from "@/lib/auth/password";
import { loginSchema } from "./schema";

export type LoginState = { error?: string; username?: string } | undefined;

// hash หลอกไว้เทียบเมื่อไม่พบ username — ให้เวลาตอบใกล้เคียงกัน (ไม่บอกใบ้ว่ามี username นี้ไหม)
const DUMMY_HASH =
  "scrypt$16384$8$1$AAAAAAAAAAAAAAAAAAAAAA==$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA==";

/**
 * ระบบจริงควรเพิ่ม rate limit ต่อ IP (เช่น Redis fixed window) ก่อนตรวจรหัสผ่าน
 */
export async function login(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const parsed = loginSchema.safeParse({ username: formData.get("username"), password: formData.get("password") });
  const username = String(formData.get("username") ?? "");
  if (!parsed.success) return { error: parsed.error.issues[0].message, username };

  const [row] = await db
    .select({ id: user.id, passwordHash: user.passwordHash })
    .from(user)
    .where(eq(user.username, parsed.data.username))
    .limit(1);

  const ok = await verifyPassword(parsed.data.password, row?.passwordHash ?? DUMMY_HASH);
  if (!row || !ok) return { error: "ชื่อผู้ใช้งานหรือรหัสผ่านไม่ถูกต้อง", username };

  await createSessionCookie(row.id);
  redirect("/items");
}

export async function logout() {
  await deleteSessionCookie();
  redirect("/login");
}
