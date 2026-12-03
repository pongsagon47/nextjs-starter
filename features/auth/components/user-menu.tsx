import { unstable_rethrow } from "next/navigation";
import { Button } from "@/components/ui/button";
import { logout } from "@/features/auth/action";
import { verifySession } from "@/features/auth/session";

/**
 * ชื่อผู้ใช้ + ปุ่มออกจากระบบ — อ่าน session จึงต้องอยู่ใน <Suspense>
 * อยู่ใน layout: ถ้าโหลดชื่อไม่ได้ (backend ล่ม) แสดงแค่ปุ่มออกจากระบบ ไม่ให้ทั้งแอปกลายเป็นหน้า error
 * (error.tsx ของ segment ไม่ครอบ layout ของ segment เดียวกัน) — ส่วนเนื้อหาของหน้าจะแสดงหน้า error เอง
 */
export async function UserMenu() {
  const session = await verifySession().catch((err: unknown) => {
    unstable_rethrow(err); // 401 → /login ยังต้องทำงาน
    return null;
  });
  return (
    <div className="flex items-center gap-3 text-sm">
      {session && <span className="text-ink-2">{session.name}</span>}
      <form action={logout}>
        <Button type="submit" variant="outline" size="sm">
          ออกจากระบบ
        </Button>
      </form>
    </div>
  );
}
