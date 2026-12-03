import { ButtonLink } from "@/components/ui/button";
import { StatusPage } from "@/components/ui/status-page";

/** notFound() จากหน้าในแอป (เช่น /items/999) — แสดงในโครงของแอป (header + เมนู) */
export default function AppNotFound() {
  return (
    <StatusPage code="404" title="ไม่พบข้อมูล" description="รายการนี้อาจถูกลบไปแล้ว หรือลิงก์ไม่ถูกต้อง">
      <ButtonLink href="/" variant="outline">
        กลับหน้าแรก
      </ButtonLink>
    </StatusPage>
  );
}
