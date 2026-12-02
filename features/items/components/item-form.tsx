"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useActionState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/form";
import { useToastHost } from "@/components/ui/use-toast";
import { createItem } from "@/features/items/action";
import { itemKeys } from "@/features/items/domain";

export function ItemForm() {
  const [state, action, pending] = useActionState(createItem, undefined);
  const toast = useToastHost();
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!state?.ok) return;
    toast("เพิ่มรายการแล้ว");
    // รายการในหน้ามาจาก cache ของ TanStack — action refresh() แค่ฝั่ง server จึงต้องล้าง cache เองด้วย
    queryClient.invalidateQueries({ queryKey: itemKeys.all });
  }, [state, toast, queryClient]);

  const fieldErrors = state && !state.ok ? state.fieldErrors : undefined;
  const values = state && !state.ok ? state.values : undefined;

  return (
    // key: React ล้างฟอร์มหลัง action เสมอ → ตอน error สร้างฟอร์มใหม่ด้วยค่าเดิม (defaultValue)
    <form key={JSON.stringify(values ?? {})} action={action} className="flex flex-col gap-3 rounded-xl border border-line bg-white p-4">
      <Field label="ชื่อ" required error={fieldErrors?.name?.[0]}>
        <Input name="name" defaultValue={values?.name} invalid={!!fieldErrors?.name} maxLength={200} />
      </Field>
      <Field label="หมายเหตุ" error={fieldErrors?.note?.[0]}>
        <Textarea name="note" defaultValue={values?.note} invalid={!!fieldErrors?.note} maxLength={500} />
      </Field>

      {state && !state.ok && !fieldErrors && (
        <p role="alert" className="text-sm text-error">
          {state.error}
        </p>
      )}

      <Button type="submit" disabled={pending} className="self-end">
        {pending ? "กำลังบันทึก…" : "เพิ่มรายการ"}
      </Button>
    </form>
  );
}
