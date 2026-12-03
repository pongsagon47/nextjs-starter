import type { ReactNode } from "react";

/** หน้าสถานะ (403, 404, error) หน้าตาเดียวกันทั้งแอป — children = ปุ่ม */
export function StatusPage({
  code,
  title,
  description,
  children,
}: {
  code: ReactNode;
  title: string;
  description?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="flex min-h-[60dvh] flex-col items-center justify-center gap-3 px-4 py-16 text-center">
      <p className="text-6xl font-bold text-primary">{code}</p>
      <h1 className="text-xl font-semibold">{title}</h1>
      {description && <p className="max-w-sm text-sm text-ink-2">{description}</p>}
      {children && <div className="mt-3 flex flex-wrap justify-center gap-2">{children}</div>}
    </div>
  );
}
