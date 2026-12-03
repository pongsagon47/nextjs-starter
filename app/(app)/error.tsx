"use client";

import { useEffect } from "react";
import { Button, ButtonLink } from "@/components/ui/button";
import { StatusPage } from "@/components/ui/status-page";

/**
 * error ที่ไม่ได้จัดการระหว่าง render หน้าในแอป: API 500, network ล่ม, bug — แสดงในโครงของแอป
 * production: Next ไม่ส่งข้อความจริงมาที่ browser มีแค่ digest ไว้ค้นใน log ของ server → แสดงให้ผู้ใช้แจ้งกลับได้
 * (401/403 ไม่มาถึงที่นี่ — serverApi พาไป /login, /forbidden แล้ว)
 */
export default function AppError({ error, retry }: { error: unknown; retry: () => void }) {
  const digest = error instanceof Error && "digest" in error ? String(error.digest) : undefined;

  useEffect(() => {
    // ที่ส่ง error ไประบบเก็บ log (เช่น Sentry) ถ้ามี
    console.error(error);
  }, [error]);

  return (
    <StatusPage
      code="500"
      title="ระบบขัดข้องชั่วคราว"
      description={
        <>
          ลองใหม่อีกครั้ง หากยังไม่ได้กรุณาแจ้งผู้ดูแลระบบ
          {digest && <span className="mt-2 block font-mono text-xs text-ink-3">รหัสอ้างอิง: {digest}</span>}
        </>
      }
    >
      <Button onClick={() => retry()}>ลองใหม่</Button>
      <ButtonLink href="/" variant="outline">
        กลับหน้าแรก
      </ButtonLink>
    </StatusPage>
  );
}
