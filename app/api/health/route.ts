import { connection } from "next/server";
import { apiUrl } from "@/lib/api/config";

/**
 * health check (เช่น probe ของ k8s)
 * - GET /api/health          → liveness: process ยังตอบได้ (ไม่แตะ backend — backend ล่มไม่ควรทำให้ pod ถูก restart)
 * - GET /api/health?ready=1  → readiness: backend ตอบ GET /health ได้
 * ตอบแค่ ok/fail — รายละเอียด error ไปอยู่ใน log
 */
export async function GET(req: Request) {
  await connection();
  const headers = { "Cache-Control": "no-store" };
  if (new URL(req.url).searchParams.get("ready") !== "1") return Response.json({ status: "ok" }, { headers });

  try {
    const res = await fetch(`${apiUrl()}/health`, { signal: AbortSignal.timeout(2000), cache: "no-store" });
    if (!res.ok) throw new Error(`status ${res.status}`);
    return Response.json({ status: "ok" }, { headers });
  } catch (err) {
    console.error("[health] api:", err instanceof Error ? err.message : err);
    return Response.json({ status: "unavailable" }, { status: 503, headers });
  }
}
