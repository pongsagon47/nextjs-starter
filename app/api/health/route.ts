import { sql } from "drizzle-orm";
import { connection } from "next/server";
import { db } from "@/db";

const withTimeout = <T,>(p: Promise<T>, ms: number) =>
  Promise.race([p, new Promise<never>((_, reject) => setTimeout(() => reject(new Error("timeout")), ms))]);

/**
 * health check (เช่น probe ของ k8s)
 * - GET /api/health          → liveness: process ยังตอบได้ (ไม่แตะ DB — DB ล่มไม่ควรทำให้ pod ถูก restart)
 * - GET /api/health?ready=1  → readiness: ต่อ MySQL ได้
 * ตอบแค่ ok/fail — รายละเอียด error ไปอยู่ใน log
 */
export async function GET(req: Request) {
  await connection();
  const headers = { "Cache-Control": "no-store" };
  if (new URL(req.url).searchParams.get("ready") !== "1") return Response.json({ status: "ok" }, { headers });

  try {
    await withTimeout(db.execute(sql`SELECT 1`), 2000);
    return Response.json({ status: "ok" }, { headers });
  } catch (err) {
    console.error("[health] mysql:", (err as { cause?: unknown }).cause ?? err);
    return Response.json({ status: "unavailable" }, { status: 503, headers });
  }
}
