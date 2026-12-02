# nextjs-starter (branch `api`)

Next.js 16 (App Router) starter แบบ **Feature-first Layered Architecture** สำหรับกรณีที่ **Next เป็น frontend ของ backend API** (ไม่ต่อ DB เอง)

- Next.js 16 (`cacheComponents`), React 19, Tailwind CSS v4, TypeScript, zod 4
- TanStack Query v5 สำหรับข้อมูลฝั่ง browser (ค้นหาขณะพิมพ์, mutation)
- login กับ backend → access + refresh token เก็บใน **cookie httpOnly** (JavaScript ฝั่ง browser อ่านไม่ได้) และ **refresh อัตโนมัติ** ใน `proxy.ts`
- mock API ในตัว (`scripts/mock-api.mjs`, node:http ไม่มี dependency) — รันได้ทันทีโดยไม่ต้องมี backend
- feature ตัวอย่าง `items`: หน้าแรก render บน server แล้วส่งต่อให้ TanStack (hydrate), ค้นหาจาก browser, สร้าง/ลบด้วย server action, เปลี่ยนสถานะด้วย `useMutation`
- Docker: image แบบ standalone + `compose.yaml` (mock API + แอป)

> branch `main` = ต่อ MySQL เองด้วย Drizzle · branch `api` = ใช้ backend API

## เริ่มใช้

```bash
npx degit pongsagon47/nextjs-starter#api my-app
cd my-app
pnpm install
cp .env.example .env
pnpm mock-api        # terminal 1 — mock backend ที่ http://127.0.0.1:4000 (login: admin / Admin@1234)
pnpm dev             # terminal 2
```

ใช้ backend จริง: ตั้ง `API_URL` ใน `.env` แล้วไม่ต้องเปิด mock — สัญญาของ API (endpoint, รูปแบบ token และ error) อยู่บนหัวไฟล์ `scripts/mock-api.mjs`

## การทำงานของ token

```
login (server action) ── POST /auth/login ──▶ backend
   └─ ตั้ง cookie httpOnly: access_token (หมดก่อน backend 30 วิ) + refresh_token

ทุก request ── proxy.ts
   ├─ มี access_token            → ผ่าน
   ├─ ไม่มี แต่มี refresh_token → POST /auth/refresh → ใส่ token ใหม่ใน request นี้ + ตั้ง cookie ใน response
   └─ ไม่มีทั้งคู่ / refresh ไม่ได้ → /login (หน้า) หรือ 401 (/api/backend)

server component / action ── lib/api/server.ts ── Bearer จาก cookie ──▶ backend
browser (hook.ts)          ── /api/backend/* (route ของ Next แนบ Bearer) ──▶ backend
```

- refresh ทำที่ `proxy.ts` เพราะ Server Component ตั้ง cookie ไม่ได้ — ถ้า refresh ตอน render จะเก็บ refresh token ที่หมุนใหม่ไม่ได้
- หลาย request พร้อมกันใช้ผล refresh เดียวกัน (`lib/api/refresh.ts`) ไม่หมุน token ซ้ำ — แต่ถ้ารันหลาย instance แนะนำให้ backend ยอมให้ refresh token เก่าใช้ซ้ำได้ช่วงสั้นๆ (mock ให้ 10 วินาที)
- `NEXT_PUBLIC_API_MODE=direct`: browser เรียก backend ตรง — ต้องตั้ง `NEXT_PUBLIC_API_URL`, `COOKIE_DOMAIN` (parent domain ร่วมกัน) และ backend ต้องอ่าน token จาก cookie + เปิด CORS แบบ credentials

## Docker

```bash
docker compose up -d mock-api                # แค่ mock API ไว้รัน pnpm dev บนเครื่อง
docker compose --profile app up --build      # mock API + แอป ที่ http://localhost:3000 (APP_PORT)
```

- `Dockerfile` 3 stage (deps → build → runtime) ใช้ `node:24-alpine` รันด้วย user `node`
- `NEXT_PUBLIC_*` ถูกฝังตอน build → ส่งเป็น `--build-arg` · `API_URL` / `COOKIE_DOMAIN` ตั้งตอนรัน
- deploy หลาย instance: build ด้วย `--build-arg NEXT_DEPLOYMENT_ID=<tag>` และ `--secret id=next_actions_key,env=NEXT_SERVER_ACTIONS_ENCRYPTION_KEY` (key เดียวกันทุก build)

## โครงสร้าง

```
app/
├── layout.tsx · globals.css       Providers (TanStack) + ToastProvider
├── login/page.tsx
├── (app)/layout.tsx               โครงหน้าหลัง login
├── (app)/items/page.tsx           prefetch บน server → HydrationBoundary
├── (app)/items/[id]/page.tsx
└── api/
    ├── backend/[...path]/route.ts proxy ให้ browser เรียก backend (แนบ token)
    └── health/route.ts            liveness / readiness (?ready=1 เช็ค backend)

features/
├── auth/                     session.ts (verifySession → GET /auth/me) · action.ts (login/logout) · schema.ts · components/
├── shared/action-runner.ts   runAction(): แปลง ApiError → { ok: false, error, fieldErrors } · 401 → /login
└── items/
    ├── api.ts                   endpoint (เขียนครั้งเดียว) — รับ ApiClient, แปลงรูปแบบ API → type ของ UI · page ส่ง serverApi, hook ส่ง browserApi
    ├── action.ts                "use server" — ตรวจ input (zod) → api.ts → refresh()
    ├── hook.ts                  "use client" — useQuery / useMutation + browserApi
    ├── domain.ts                type ของ UI, query key, ป้าย, กฎสำหรับซ่อน/แสดงปุ่ม
    ├── schema.ts                zod — form และ action ใช้ตัวเดียวกัน
    └── components/

lib/api/                      client.ts (fetch + ApiError) · config.ts (cookie, API_URL) · server.ts · browser.ts · refresh.ts
components/providers.tsx      QueryClientProvider
components/ui/                Button, form, toast
proxy.ts                      ตรวจ cookie + refresh token อัตโนมัติ
scripts/mock-api.mjs          mock backend
```

## เลือกทางไหน

| งาน | ทาง |
|---|---|
| ข้อมูลที่แสดงตอนเปิดหน้า | server: Server Component เรียก `api.ts` ด้วย `serverApi` |
| ฟอร์ม / ปุ่มที่เขียนข้อมูล | server action (`action.ts`) |
| ค้นหาขณะพิมพ์, กรองสด, polling, infinite scroll | browser: `hook.ts` |
| render บน server ก่อนแล้ว client ทำต่อ | prefetch + `HydrationBoundary` ด้วย query key เดียวกัน (ดู `items/page.tsx`) |

หลังเขียนข้อมูล ต้องอัปเดตทั้งสองฝั่ง: `refresh()` / `router.refresh()` สำหรับส่วนที่ render บน server และ `invalidateQueries(itemKeys.all)` สำหรับ cache ของ TanStack

## เพิ่ม feature ใหม่

1. `features/<name>/domain.ts` — type ที่ UI ใช้ (เขียนเอง) + query key
2. `api.ts` — endpoint ของ backend + แปลงรูปแบบดิบ (snake_case, ISO string) เป็น type ของ UI
3. `action.ts` / `hook.ts` เฉพาะที่ต้องใช้ · `schema.ts` สำหรับ input · ไม่ต้องมี `repository.ts` — ฝั่ง server เรียก `api.ts` กับ `serverApi` ตรงๆ (เพิ่มเมื่อมี logic ฝั่ง server จริง เช่นรวมหลาย endpoint หรือ cache)
4. แยก `service.ts` เมื่อ workflow เรียก API หลายตัวต่อกัน, ถูกเรียกจากหลายจุด หรือยาวเกิน ~60 บรรทัด (ดู docs/architecture-rules.md §5)
5. หน้า `app/(app)/<name>/page.tsx` + ลิงก์ใน `app/(app)/layout.tsx`

กฎเต็มอยู่ใน [docs/architecture-rules.md](docs/architecture-rules.md) · ESLint บังคับ: ห้าม import จาก `app/`, ห้ามใช้ `_components`, `components/ui` / `lib` ห้าม import `features/`

## ใช้กับ Claude Code

Claude อ่าน `CLAUDE.md` เองทุกครั้ง และ `CLAUDE.md` ชี้ไปที่กฎใน `docs/architecture-rules.md` — ไม่ติดตั้งอะไรเพิ่มก็ทำตามโครงนี้ได้

แนะนำให้ติดตั้ง skill `nextjs-structure` จาก [share-skill](https://github.com/pongsagon47/share-skill) เพิ่ม (ครั้งเดียวต่อเครื่อง) — มีส่วน backend API (`references/api.md`) โดยเฉพาะ:

```bash
git clone https://github.com/pongsagon47/share-skill.git ~/share-skill && ~/share-skill/install.sh
```

`docs/architecture-rules.md` เป็นสำเนาจาก share-skill — แก้กฎที่ต้นฉบับแล้ว copy มาทับ
