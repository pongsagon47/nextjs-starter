/**
 * ค่ากลางของการต่อ backend — ไม่ import อะไรที่เป็น server-only (proxy.ts และ route handler ใช้ด้วย)
 *
 * token เก็บใน cookie httpOnly 2 ตัว — JavaScript ฝั่ง browser อ่านไม่ได้
 * - access: หมดอายุก่อน backend เล็กน้อย (ACCESS_SKEW_SECONDS) → cookie หายไปเอง → proxy.ts ใช้ refresh ขอชุดใหม่ก่อนถึง backend
 * - refresh: อายุตาม refreshExpiresIn
 */
export const ACCESS_COOKIE = "access_token";
export const REFRESH_COOKIE = "refresh_token";
const ACCESS_SKEW_SECONDS = 30;

/** ผลของ /auth/login และ /auth/refresh */
export type TokenSet = { accessToken: string; refreshToken: string; expiresIn: number; refreshExpiresIn: number };

type CookieOptions = { httpOnly: true; secure: boolean; sameSite: "lax"; path: "/"; maxAge: number; domain?: string };

/** cookie ที่ต้องตั้งจาก TokenSet — ใช้ทั้ง login action (cookies()) และ proxy.ts (response.cookies) */
export function tokenCookies(t: TokenSet): [name: string, value: string, options: CookieOptions][] {
  const base = {
    httpOnly: true as const,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/" as const,
    // โหมด direct: ต้องเป็น parent domain ที่ backend เห็นด้วย เช่น .example.com
    domain: process.env.COOKIE_DOMAIN || undefined,
  };
  return [
    [ACCESS_COOKIE, t.accessToken, { ...base, maxAge: Math.max(t.expiresIn - ACCESS_SKEW_SECONDS, 1) }],
    [REFRESH_COOKIE, t.refreshToken, { ...base, maxAge: t.refreshExpiresIn }],
  ];
}

/** URL ของ backend สำหรับเรียกจากฝั่ง server (ไม่ส่งให้ browser) */
export function apiUrl() {
  const url = process.env.API_URL;
  if (!url) throw new Error("API_URL is not set");
  return url.replace(/\/+$/, "");
}

/** ลบ cookie token — ต้องระบุ path/domain เดียวกับตอนตั้ง */
export function clearTokenCookies(store: { delete(options: { name: string; path: string; domain?: string }): unknown }) {
  for (const name of [ACCESS_COOKIE, REFRESH_COOKIE]) store.delete({ name, path: "/", domain: process.env.COOKIE_DOMAIN || undefined });
}
