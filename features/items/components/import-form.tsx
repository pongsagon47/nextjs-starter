"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button, ButtonLink } from "@/components/ui/button";
import { useToastHost } from "@/components/ui/use-toast";
import { commitImport, previewImport } from "@/features/items/action";
import type { ImportPlan, ImportPlanRow } from "@/features/items/service";

const KIND_LABEL: Record<ImportPlanRow["kind"], { label: string; className: string }> = {
  create: { label: "สร้างใหม่", className: "text-success" },
  update: { label: "แก้ไข", className: "text-primary" },
  unchanged: { label: "ไม่เปลี่ยน", className: "text-ink-2" },
  error: { label: "ผิด", className: "text-error" },
};

/** เลือกไฟล์ → ตรวจสอบ (preview) → ยืนยัน (ส่งไฟล์เดิมอีกครั้ง — server ไม่เก็บอะไรระหว่างสองขั้น) */
export function ImportForm() {
  const [file, setFile] = useState<File | null>(null);
  const [plan, setPlan] = useState<ImportPlan | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const toast = useToastHost();
  const router = useRouter();

  function formData() {
    const data = new FormData();
    if (file) data.set("file", file);
    return data;
  }

  function preview() {
    startTransition(async () => {
      const result = await previewImport(formData());
      setPlan(result.ok ? result.plan : null);
      setError(result.ok ? null : result.error);
    });
  }

  function commit() {
    startTransition(async () => {
      const result = await commitImport(formData());
      if (!result.ok) {
        setPlan(null);
        setError(result.error);
        return;
      }
      toast(`นำเข้าแล้ว: สร้าง ${result.created} · แก้ไข ${result.updated} รายการ`);
      router.push("/items");
    });
  }

  const changed = plan?.rows.filter((r) => r.kind === "create" || r.kind === "update").length ?? 0;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-line bg-white p-4">
        <input
          type="file"
          accept=".csv,text/csv"
          onChange={(e) => {
            setFile(e.target.files?.[0] ?? null);
            setPlan(null);
            setError(null);
          }}
          className="min-w-0 flex-1 text-sm file:mr-3 file:rounded-lg file:border file:border-line file:bg-white file:px-3 file:py-1.5"
        />
        <Button variant="outline" disabled={!file || pending} onClick={preview}>
          {pending && !plan ? "กำลังตรวจสอบ…" : "ตรวจสอบไฟล์"}
        </Button>
        <ButtonLink href="/templates/items.csv" download variant="outline" size="md">
          ไฟล์ตัวอย่าง
        </ButtonLink>
      </div>

      {error && (
        <p role="alert" className="rounded-lg bg-error-soft px-3 py-2 text-sm text-error">
          {error}
        </p>
      )}

      {plan && (
        <section className="flex flex-col gap-3">
          <PlanTable rows={plan.rows} />
          {plan.hasErrors ? (
            <p className="text-sm text-error">แก้แถวที่ผิดในไฟล์ แล้วเลือกไฟล์ใหม่ — ไม่มีอะไรถูกบันทึกจนกว่าทุกแถวจะถูกต้อง</p>
          ) : (
            <Button disabled={pending || changed === 0} onClick={commit} className="self-end">
              {changed === 0 ? "ไม่มีข้อมูลที่เปลี่ยน" : pending ? "กำลังนำเข้า…" : `ยืนยันนำเข้า ${changed} รายการ`}
            </Button>
          )}
        </section>
      )}
    </div>
  );
}

function PlanTable({ rows }: { rows: ImportPlanRow[] }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-line bg-white">
      <table className="w-full text-sm">
        <thead className="bg-surface-alt text-left text-ink-2">
          <tr>
            <th className="px-3 py-2 font-medium">แถว</th>
            <th className="px-3 py-2 font-medium">ชื่อ</th>
            <th className="px-3 py-2 font-medium">ผล</th>
            <th className="px-3 py-2 font-medium">รายละเอียด</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.map((r) => (
            <tr key={r.row}>
              <td className="px-3 py-2 text-ink-2">{r.row}</td>
              <td className="px-3 py-2">{r.name || "—"}</td>
              <td className={`px-3 py-2 font-medium whitespace-nowrap ${KIND_LABEL[r.kind].className}`}>{KIND_LABEL[r.kind].label}</td>
              <td className="px-3 py-2 text-ink-2">{r.kind === "error" ? r.message : r.kind === "update" ? r.changes.join(", ") : ""}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
