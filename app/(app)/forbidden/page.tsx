import { ButtonLink } from "@/components/ui/button";
import { StatusPage } from "@/components/ui/status-page";

/** ปลายทางของ requirePermission / serverApi (403) — ไม่มีข้อมูลของผู้ใช้ จึงไม่ต้องตรวจอะไร */
export default function ForbiddenPage() {
  return (
    <StatusPage code="403" title="ไม่มีสิทธิ์เข้าถึงหน้านี้" description="ติดต่อผู้ดูแลระบบหากต้องการสิทธิ์เพิ่ม">
      <ButtonLink href="/" variant="outline">
        กลับหน้าแรก
      </ButtonLink>
    </StatusPage>
  );
}
