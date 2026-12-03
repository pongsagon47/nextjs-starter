"use client";

import { StatusPage } from "@/components/ui/status-page";
import "./globals.css";

/**
 * error ใน root layout (ด่านสุดท้าย) — แทนที่ทั้งเอกสาร จึงต้องมี <html>/<body> และ import style เอง
 * (font ของ root layout ไม่มาด้วย ใช้ font ของระบบ)
 */
export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  const digest = error instanceof Error && "digest" in error ? String(error.digest) : undefined;
  return (
    <html lang="th">
      <body className="min-h-full font-sans">
        <title>ระบบขัดข้อง</title>
        <StatusPage code="500" title="ระบบขัดข้อง" description={digest && <span className="font-mono text-xs">รหัสอ้างอิง: {digest}</span>}>
          <button onClick={() => retry()} className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white">
            ลองใหม่
          </button>
        </StatusPage>
      </body>
    </html>
  );
}
