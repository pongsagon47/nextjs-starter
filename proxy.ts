import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE } from "@/lib/auth/session-cookie";
import { verifyToken } from "@/lib/auth/token";

/**
 * Optimistic check จาก cookie อย่างเดียว (ไม่แตะ DB) — ทุกหน้ายกเว้น /login ต้องมี session
 * การตรวจจริงอยู่ที่ verifySession() (features/auth/session.ts) ซึ่งทุก page/action ต้องเรียกเอง
 */
export default function proxy(req: NextRequest) {
  if (req.nextUrl.pathname === "/login") return NextResponse.next();
  const session = verifyToken(req.cookies.get(SESSION_COOKIE)?.value, "user");
  if (!session) return NextResponse.redirect(new URL("/login", req.nextUrl));
  return NextResponse.next();
}

export const config = {
  // ไม่รันกับ api / static assets / ไฟล์ที่มีนามสกุล
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|.*\\.[\\w]+$).*)"],
};
