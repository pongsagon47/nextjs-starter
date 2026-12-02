import Link from "next/link";
import { ImportForm } from "@/features/items/components/import-form";
import { ITEM_IMPORT_COLUMNS } from "@/features/items/domain";

/** ไม่มีข้อมูลที่ต้องโหลด — action ตรวจ session เอง (proxy.ts พาไป /login ถ้าไม่มี cookie) */
export default function ImportItemsPage() {
  return (
    <div className="flex flex-col gap-4">
      <Link href="/items" className="text-sm text-ink-2 hover:text-ink">
        ← กลับไปหน้ารายการ
      </Link>
      <h1 className="text-xl font-semibold">นำเข้ารายการจาก CSV</h1>
      <p className="text-sm text-ink-2">
        คอลัมน์: {Object.values(ITEM_IMPORT_COLUMNS).join(", ")} · ชื่อที่มีอยู่แล้ว = แก้ไขหมายเหตุ/สถานะ · ชื่อใหม่ = สร้าง · บันทึกเมื่อทุกแถวถูกต้องเท่านั้น
      </p>
      <ImportForm />
    </div>
  );
}
