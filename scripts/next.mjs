// รัน `next <command>` โดยอ่าน PORT จากไฟล์ .env*
// Next.js อ่าน PORT จาก .env ไม่ได้ เพราะเปิด HTTP server ก่อนโหลด .env
// (ดู node_modules/next/dist/docs/01-app/03-api-reference/06-cli/next.md)
//
// ลำดับความสำคัญ: --port/-p ที่ส่งมาเอง > PORT ใน shell > .env.{mode}.local > .env.local > .env.{mode} > .env
import { spawn } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { parseEnv } from "node:util";

const args = process.argv.slice(2);
const command = args[0];
const mode = command === "dev" ? "development" : "production";

function readPortFromEnvFiles() {
  const files = [`.env.${mode}.local`, ".env.local", `.env.${mode}`, ".env"];
  for (const file of files) {
    if (!existsSync(file)) continue;
    const port = parseEnv(readFileSync(file, "utf8")).PORT;
    if (port) return port;
  }
  return undefined;
}

const hasPortFlag = args.some((a) => a === "-p" || a === "--port" || a.startsWith("--port="));
const port = hasPortFlag ? undefined : (process.env.PORT ?? readPortFromEnvFiles());

const nextBin = createRequire(import.meta.url).resolve("next/dist/bin/next");
const child = spawn(process.execPath, [nextBin, ...args, ...(port ? ["--port", port] : [])], {
  stdio: "inherit",
});

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => child.kill(signal));
}
child.on("exit", (code, signal) => {
  if (signal) process.kill(process.pid, signal);
  else process.exit(code ?? 0);
});
