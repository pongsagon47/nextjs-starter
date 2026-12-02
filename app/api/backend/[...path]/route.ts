import { cookies } from "next/headers";
import type { NextRequest } from "next/server";
import { ACCESS_COOKIE, apiUrl } from "@/lib/api/config";

/**
 * proxy ให้ browser เรียก backend ผ่าน Next (โหมด proxy ของ lib/api/browser.ts)
 * แนบ access token จาก cookie httpOnly — browser ไม่เคยเห็น token · proxy.ts refresh ให้ก่อนถึงที่นี่แล้ว
 */
async function forward(req: NextRequest, { params }: RouteContext<"/api/backend/[...path]">) {
  const { path } = await params;
  const base = new URL(`${apiUrl()}/`);
  const target = new URL(path.map(encodeURIComponent).join("/") + req.nextUrl.search, base);
  if (target.origin !== base.origin) return new Response("Bad path", { status: 400 });

  const headers = new Headers(req.headers);
  headers.delete("cookie");
  headers.delete("host");
  const token = (await cookies()).get(ACCESS_COOKIE)?.value;
  if (token) headers.set("Authorization", `Bearer ${token}`);

  const hasBody = !["GET", "HEAD"].includes(req.method);
  const res = await fetch(target, {
    method: req.method,
    headers,
    body: hasBody ? req.body : undefined,
    redirect: "manual",
    signal: AbortSignal.timeout(15_000),
    ...(hasBody ? { duplex: "half" } : {}),
  } as RequestInit);

  // fetch ถอดการบีบอัดแล้ว → ตัด header ที่อธิบายรูปแบบเดิมทิ้ง · ไม่ส่ง cookie ของ backend ให้ browser
  const out = new Headers(res.headers);
  out.delete("content-encoding");
  out.delete("content-length");
  out.delete("set-cookie");
  return new Response(res.body, { status: res.status, headers: out });
}

export { forward as GET, forward as POST, forward as PUT, forward as PATCH, forward as DELETE };
