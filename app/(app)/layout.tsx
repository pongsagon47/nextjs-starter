import Link from "next/link";
import { Suspense } from "react";
import { UserMenu } from "@/features/auth/components/user-menu";

/** โครงหน้าหลังเข้าสู่ระบบ — ไม่ตรวจ session ที่นี่ (layout ไม่ render ใหม่ตอนเปลี่ยนหน้า) ทุก page ตรวจเอง */
export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="border-b border-line bg-white">
        <div className="mx-auto flex h-14 max-w-4xl items-center gap-6 px-4">
          <Link href="/items" className="font-semibold">
            Starter
          </Link>
          <nav className="flex-1 text-sm">
            <Link href="/items" className="text-ink-2 hover:text-ink">
              รายการ
            </Link>
          </nav>
          <Suspense>
            <UserMenu />
          </Suspense>
        </div>
      </header>
      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-6">{children}</main>
    </div>
  );
}
