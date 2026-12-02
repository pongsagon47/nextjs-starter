"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { ApiError, createApiClient } from "@/lib/api/client";
import { apiUrl, clearTokenCookies, REFRESH_COOKIE, tokenCookies, type TokenSet } from "@/lib/api/config";
import { loginSchema } from "./schema";

export type LoginState = { error?: string; username?: string } | undefined;

/** login กับ backend แล้วเก็บ token ใน cookie httpOnly — rate limit อยู่ที่ backend */
export async function login(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const username = String(formData.get("username") ?? "");
  const parsed = loginSchema.safeParse({ username, password: formData.get("password") });
  if (!parsed.success) return { error: parsed.error.issues[0].message, username };

  let tokens: TokenSet;
  try {
    tokens = await createApiClient({ baseUrl: apiUrl })<TokenSet>("/auth/login", { method: "POST", json: parsed.data });
  } catch (err) {
    if (err instanceof ApiError && err.status < 500) return { error: err.message, username };
    throw err;
  }

  const store = await cookies();
  for (const [name, value, options] of tokenCookies(tokens)) store.set(name, value, options);
  redirect("/items");
}

export async function logout() {
  const store = await cookies();
  const refreshToken = store.get(REFRESH_COOKIE)?.value;
  // แจ้ง backend ให้เพิกถอน refresh token — ล้มเหลวก็ลบ cookie ต่อ
  if (refreshToken) {
    await createApiClient({ baseUrl: apiUrl, timeoutMs: 5_000 })("/auth/logout", { method: "POST", json: { refreshToken } }).catch(() => {});
  }
  clearTokenCookies(store);
  redirect("/login");
}
