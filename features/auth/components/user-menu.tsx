import { Button } from "@/components/ui/button";
import { logout } from "@/features/auth/action";
import { verifySession } from "@/features/auth/session";

/** ชื่อผู้ใช้ + ปุ่มออกจากระบบ — อ่าน session จึงต้องอยู่ใน <Suspense> */
export async function UserMenu() {
  const session = await verifySession();
  return (
    <div className="flex items-center gap-3 text-sm">
      <span className="text-ink-2">{session.name}</span>
      <form action={logout}>
        <Button type="submit" variant="outline" size="sm">
          ออกจากระบบ
        </Button>
      </form>
    </div>
  );
}
