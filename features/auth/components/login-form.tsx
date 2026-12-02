"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/form";
import { login } from "@/features/auth/action";

export function LoginForm() {
  const [state, action, pending] = useActionState(login, undefined);

  return (
    <form action={action} className="flex flex-col gap-4">
      <Field label="ชื่อผู้ใช้งาน">
        <Input name="username" autoComplete="username" required defaultValue={state?.username} placeholder="ระบุชื่อผู้ใช้งาน" />
      </Field>
      <Field label="รหัสผ่าน">
        <Input name="password" type="password" autoComplete="current-password" required placeholder="ระบุรหัสผ่าน" />
      </Field>

      {state?.error && (
        <p role="alert" className="rounded-lg bg-error-soft px-3 py-2 text-sm text-error">
          {state.error}
        </p>
      )}

      <Button type="submit" disabled={pending} size="lg" className="mt-2">
        {pending ? "กำลังเข้าสู่ระบบ…" : "เข้าสู่ระบบ"}
      </Button>
    </form>
  );
}
