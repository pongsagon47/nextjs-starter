# nextjs-starter (branch `api-tanstack`)

Next.js 16 (App Router) starter แบบ **Feature-first Layered Architecture** สำหรับกรณีที่ **Next เป็น frontend ของ backend API** (ไม่ต่อ DB เอง)

- Next.js 16 (`cacheComponents`), React 19, Tailwind CSS v4, TypeScript, zod 4
- TanStack Query v5 สำหรับข้อมูลฝั่ง browser (ค้นหาขณะพิมพ์, mutation)
- login กับ backend → access + refresh token เก็บใน **cookie httpOnly** (JavaScript ฝั่ง browser อ่านไม่ได้) และ **refresh อัตโนมัติ** ใน `proxy.ts`
- mock API ในตัว (`scripts/mock-api.mjs`, node:http ไม่มี dependency) — รันได้ทันทีโดยไม่ต้องมี backend
- feature ตัวอย่าง `items`: หน้าแรก render บน server แล้วส่งต่อให้ TanStack (hydrate), ค้นหาจาก browser, สร้าง/ลบด้วย server action, เปลี่ยนสถานะด้วย `useMutation`
- Docker: image แบบ standalone + `compose.yaml` (mock API + แอป)

| branch | ใช้เมื่อ |
|---|---|
| `main` | Next ต่อ MySQL เอง (Drizzle) |
| `api` | ใช้ backend API · ทุกอย่างผ่าน server (แบบเบา — เริ่มจากตัวนี้ถ้าไม่แน่ใจ) |
| `api-tanstack` (นี่) | `api` + เส้นทางฝั่ง client: TanStack Query + `/api/backend` สำหรับค้นหาขณะพิมพ์, polling, infinite scroll, optimistic update |

ส่วนที่ branch นี้เพิ่มจาก `api`: `features/*/hook.ts`, `components/providers.tsx`, `lib/api/browser.ts`, `lib/query.ts` (prefetch), `app/api/backend/[...path]/route.ts` · ไฟล์อื่นเหมือนกัน

## เริ่มใช้

```bash
npx degit pongsagon47/nextjs-starter#api-tanstack my-app
cd my-app
pnpm install
cp .env.example .env
pnpm mock-api        # terminal 1 — mock backend ที่ http://127.0.0.1:4000 (login: admin / Admin@1234 · viewer / Viewer@1234)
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

## สิทธิ์และการตรวจ session

backend เป็นผู้ตัดสินจริง (ตรวจ token + สิทธิ์ทุก call) — ฝั่ง Next มีหน้าที่พาผู้ใช้ไปหน้าที่ถูก และซ่อนสิ่งที่ใช้ไม่ได้

| หน้าแบบไหน | ใส่อะไร |
|---|---|
| ดึงข้อมูลจาก backend อย่างเดียว | ไม่ต้องใส่อะไร — proxy กันคนไม่มี cookie, `serverApi` เจอ 401 → `/login`, 403 → `/forbidden` |
| ต้องมีสิทธิ์เฉพาะ | `const session = await requirePermission(PERMISSIONS.items.view)` |
| ต้องใช้ข้อมูลผู้ใช้ (ชื่อ, สิทธิ์ที่ส่งลง component) | `await verifySession()` หรือใช้ session ที่ `requirePermission` คืน |
| แสดงเนื้อหาที่ต้อง login แต่ไม่ดึงอะไรจาก backend | `await verifySession()` (proxy ดูแค่ว่ามี cookie) |

- ปุ่ม/เมนู: ซ่อนด้วย `can(session.permissions, PERMISSIONS.items.edit)` ส่งลงเป็น props — เป็น UX ไม่ใช่ความปลอดภัย
- รหัสสิทธิ์อยู่ที่ `features/auth/domain.ts` (`PERMISSIONS`) — ใช้ค่าคงที่เสมอ พิมพ์ผิด TypeScript จับได้
- จุดที่จัดการ 401/403 ให้แล้ว (หน้าไม่ต้องเขียนเอง): `serverApi` (render: 401 → login, 403 → forbidden · ใน action: 403 → ข้อความ), `runAction`, `prefetch()` ใน `lib/query.ts` (ไม่กลืน redirect), `QueryCache` ใน `components/providers.tsx` (401 จาก browser → login)
- ห้าม `.catch(() => {})` รอบการเรียก `serverApi` — จะกลืน redirect ไปด้วย · ใช้ `prefetch()` หรือ catch เฉพาะ `ApiError` ที่ต้องการ
- `verifySession()` ถาม `/auth/me` (สดเสมอ, cache ต่อ request) · อยากเลี่ยงการยิง: ถอด claim จาก access token (JWT) แทน — **ต้องตรวจลายเซ็น** ด้วย key ของ backend เพราะผู้ใช้แก้ cookie ของตัวเองได้ · แก้แค่ใน `verifySession()`

## หน้าสถานะ (403 / 404 / 500)

| กรณี | ไปที่ |
|---|---|
| ไม่มีสิทธิ์ (`requirePermission`, backend 403 ระหว่าง render) | `app/(app)/forbidden/page.tsx` |
| `notFound()` ในแอป เช่น `/items/999` | `app/(app)/not-found.tsx` (ในโครงของแอป) |
| URL ที่ไม่มีหน้านี้ | `app/not-found.tsx` |
| backend 500 / ล่ม / bug ระหว่าง render หน้า | `app/(app)/error.tsx` (ในโครงของแอป มีปุ่มลองใหม่ + รหัสอ้างอิง `digest` ไว้ค้น log) |
| error จาก layout ของ `(app)` | `app/error.tsx` · error ใน root layout → `app/global-error.tsx` |
| 500 ตอนกดฟอร์ม/ปุ่ม (server action) | `runAction` แสดงข้อความ "ระบบขัดข้อง" และ log ที่ server — ไม่เปลี่ยนทั้งหน้า |

- ทุกหน้าสถานะใช้ `components/ui/status-page.tsx` หน้าตาเดียวกัน
- production ไม่ส่งข้อความ error จริงไปที่ browser — มีแค่ `digest` ที่ตรงกับ log ของ server
- component ใน layout (เช่น `UserMenu`) ไม่ควรทำให้ทั้งแอปพัง: `error.tsx` ไม่ครอบ layout ของ segment เดียวกัน → จับ error เอง (อย่าลืม `unstable_rethrow`)
- backend ล่มตอน refresh token → `proxy.ts` ไม่ลบ cookie ไม่พาไป login (แค่หน้าแสดง 500) · refresh token ถูกปฏิเสธ (4xx) เท่านั้นที่ต้อง login ใหม่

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
├── auth/                     domain.ts (PERMISSIONS, can) · session.ts (verifySession → GET /auth/me, requirePermission) · action.ts · components/
└── items/
    ├── api.ts                   endpoint (เขียนครั้งเดียว) — รับ ApiClient, แปลงรูปแบบ API → type ของ UI · page ส่ง serverApi, hook ส่ง browserApi
    ├── action.ts                "use server" — ตรวจ input (zod) → api.ts → refresh()
    ├── hook.ts                  "use client" — useQuery / useMutation + browserApi
    ├── domain.ts                type ของ UI, query key, ป้าย, กฎสำหรับซ่อน/แสดงปุ่ม
    ├── schema.ts                zod — form และ action ใช้ตัวเดียวกัน
    └── components/

lib/api/                      client.ts (fetch + ApiError) · config.ts (cookie, API_URL) · server.ts (401/403) · browser.ts · refresh.ts · action-scope.ts
lib/action-runner.ts          runAction / ActionResult / ActionError (4xx → ข้อความ · 401 → /login · error อื่น → ข้อความกลาง)
lib/query.ts                  prefetch(): ดึงข้อมูลบน server ลง QueryClient โดยไม่กลืน redirect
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
