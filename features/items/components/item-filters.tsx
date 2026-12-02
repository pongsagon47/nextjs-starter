import { ITEM_STATUSES } from "@/db/enums";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/form";
import { ITEM_STATUS_LABEL } from "@/features/items/domain";
import type { ItemFilter } from "@/features/items/schema";

/** ตัวกรองแบบ GET form — ค่าอยู่ใน URL (แชร์ลิงก์/กด back ได้) ไม่ต้องเป็น client component */
export function ItemFilters({ filter }: { filter: ItemFilter }) {
  return (
    <form className="flex flex-wrap gap-2">
      <Input name="q" type="search" defaultValue={filter.q} placeholder="ค้นหาชื่อ" size="md" className="min-w-48 flex-1" />
      <Select name="status" defaultValue={filter.status ?? ""} size="md" className="w-36">
        <option value="">ทุกสถานะ</option>
        {ITEM_STATUSES.map((s) => (
          <option key={s} value={s}>
            {ITEM_STATUS_LABEL[s].label}
          </option>
        ))}
      </Select>
      <Button type="submit" variant="outline">
        ค้นหา
      </Button>
    </form>
  );
}
