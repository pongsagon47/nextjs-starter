import { NextResponse, type NextRequest } from "next/server";
import { ACCESS_COOKIE, clearTokenCookies, REFRESH_COOKIE, tokenCookies } from "@/lib/api/config";
import { refreshTokens } from "@/lib/api/refresh";

/**
 * 1) ไม่มี token เลย → /login
 * 2) access token หมดอายุ (cookie หายไปเอง) แต่ยังมี refresh token → ขอชุดใหม่จาก backend แล้ว
 *    - ใส่ใน cookie ของ request นี้ → หน้า / action ที่กำลังจะรันเห็น token ใหม่ทันที
 *    - ตั้ง cookie ใน response → browser เก็บไว้ใช้ครั้งต่อไป
 *    ทำที่นี่เพราะ Server Component ตั้ง cookie ไม่ได้ (render ใช้ token ได้ แต่เก็บ token ที่หมุนใหม่ไม่ได้)
 * การตรวจตัวตนจริงอยู่ที่ verifySession() (features/auth/session.ts) ซึ่งถาม backend
 */
export default async function proxy(req: NextRequest) {
  if (req.nextUrl.pathname === "/login") return NextResponse.next();

  if (req.cookies.has(ACCESS_COOKIE)) return NextResponse.next();

  const refresh = req.cookies.get(REFRESH_COOKIE)?.value;
  let tokens = null;
  try {
    tokens = refresh ? await refreshTokens(refresh) : null;
  } catch {
    // backend ล่ม: ไม่ลบ cookie / ไม่พาไป login — ปล่อยผ่าน หน้าจะแสดง error แล้วลองใหม่ได้เมื่อ backend กลับมา
    return NextResponse.next();
  }
  if (!tokens) {
    const res = NextResponse.redirect(new URL("/login", req.nextUrl));
    if (refresh) clearTokenCookies(res.cookies);
    return res;
  }

  const cookies = tokenCookies(tokens);
  for (const [name, value] of cookies) req.cookies.set(name, value);
  const res = NextResponse.next({ request: { headers: req.headers } });
  for (const [name, value, options] of cookies) res.cookies.set(name, value, options);
  return res;
}

export const config = {
  // ทุกหน้า (รวม server action ที่ POST มาที่หน้า) — ไม่รันกับ /api/* (health) และ static assets
  matcher: ["/((?!api/|_next/static|_next/image|favicon.ico|.*\\.[\\w]+$).*)"],
};
