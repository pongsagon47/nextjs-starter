import { NextResponse, type NextRequest } from "next/server";
import { ACCESS_COOKIE, clearTokenCookies, REFRESH_COOKIE, tokenCookies } from "@/lib/api/config";
import { refreshTokens } from "@/lib/api/refresh";

/**
 * 1) ไม่มี token เลย → /login (หน้า) หรือ 401 (/api/backend)
 * 2) access token หมดอายุ (cookie หายไปเอง) แต่ยังมี refresh token → ขอชุดใหม่จาก backend แล้ว
 *    - ใส่ใน cookie ของ request นี้ → หน้า / action / proxy route ที่กำลังจะรันเห็น token ใหม่ทันที
 *    - ตั้ง cookie ใน response → browser เก็บไว้ใช้ครั้งต่อไป
 *    ทำที่นี่เพราะ Server Component ตั้ง cookie ไม่ได้ (render ใช้ token ได้ แต่เก็บ token ที่หมุนใหม่ไม่ได้)
 * การตรวจตัวตนจริงอยู่ที่ verifySession() (features/auth/session.ts) ซึ่งถาม backend
 */
export default async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const isApi = pathname.startsWith("/api/");
  if (pathname === "/login") return NextResponse.next();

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
    const res = isApi
      ? NextResponse.json({ code: "unauthorized", message: "กรุณาเข้าสู่ระบบใหม่" }, { status: 401 })
      : NextResponse.redirect(new URL("/login", req.nextUrl));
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
  // ทุกหน้า + /api/backend/* (proxy ไป backend) — ไม่รันกับ /api/health และ static assets
  matcher: ["/((?!api/health|_next/static|_next/image|favicon.ico|.*\\.[\\w]+$).*)"],
};
