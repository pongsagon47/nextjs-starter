import { ButtonLink } from "@/components/ui/button";
import { StatusPage } from "@/components/ui/status-page";

/** URL ที่ไม่มีหน้านี้ (ทั้งแอป) — แสดงใน root layout โดยไม่มีโครงของแอป */
export default function NotFound() {
  return (
    <main>
      <StatusPage code="404" title="ไม่พบหน้าที่ต้องการ" description="ลิงก์อาจผิด หรือหน้านี้ถูกย้าย/ลบไปแล้ว">
        <ButtonLink href="/">กลับหน้าแรก</ButtonLink>
      </StatusPage>
    </main>
  );
}
