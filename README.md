# nextjs-starter

Next.js 16 (App Router) starter แบบ **Feature-first Layered Architecture**: แบ่งโค้ดตาม feature ก่อน แล้วในแต่ละ feature แบ่งชั้น `action → service → repository` + `domain`

- Next.js 16 (`cacheComponents`), React 19, Tailwind CSS v4, TypeScript
- Drizzle ORM + MySQL 8, zod 4
- login ด้วย username/password (scrypt) + cookie session ที่เซ็นด้วย HMAC
- feature ตัวอย่าง `items` ครบทุกชั้น: list + ค้นหา, สร้าง (form + zod), เปลี่ยนสถานะ (row lock + กฎใน domain), ลบ
- Docker: image แบบ standalone + `compose.yaml` (MySQL, migrate, แอป)

> branch `main` = Drizzle · branch อื่น (เช่น `prisma`) จะแตกจาก `main` และเปลี่ยนแค่ชั้น DB

## เริ่มใช้

```bash
npx degit pongsagon47/nextjs-starter my-app   # หรือ git clone แล้วลบ .git
cd my-app
pnpm install
cp .env.example .env        # ใส่ DB_* และ SESSION_SECRET (openssl rand -base64 32)
pnpm db:migrate
pnpm db:seed                # login: admin / Admin@1234
pnpm dev
```

ต้องมี MySQL 8.0.16+ และ database ตาม `DB_NAME` — ไม่มีก็ใช้ MySQL จาก compose ได้: `docker compose up -d mysql` (สร้าง DB + user ตาม `DB_*` ใน `.env` ให้เอง)

## Docker

```bash
docker compose up -d mysql                  # แค่ MySQL ไว้รัน pnpm dev บนเครื่อง
docker compose --profile app up --build     # MySQL → migrate → แอป ที่ http://localhost:3000 (APP_PORT)
docker compose --profile app run --rm -e APP_USERNAME=admin -e APP_PASSWORD='…' app node ops/create-user.cjs
```

- `Dockerfile` 3 stage (deps → build → runtime) ใช้ `node:24-alpine` รันด้วย user `node` ไม่ใช่ root
- image มี `server.js` (เว็บ) + `ops/migrate.cjs` (migrate ก่อนเว็บเริ่ม — compose service `migrate` หรือ k8s Job) + `ops/create-user.cjs` (สร้างผู้ใช้/รีเซ็ตรหัสผ่านบน env จริงแทน seed) — สคริปต์ ops bundle ด้วย esbuild (`pnpm build:ops`) image จึงไม่ต้องมี drizzle-kit
- deploy หลาย instance: build ด้วย `--build-arg NEXT_DEPLOYMENT_ID=<tag>` และ `--secret id=next_actions_key,env=NEXT_SERVER_ACTIONS_ENCRYPTION_KEY` (key เดียวกันทุก build) ไม่งั้น Server Action ของหน้าที่เปิดค้างไว้จะเรียกไม่ได้หลัง deploy

## โครงสร้าง

```
app/                          ← route เท่านั้น — page.tsx ประกอบหน้าจาก features
├── layout.tsx · globals.css     (design tokens ใน @theme)
├── login/page.tsx
├── (app)/layout.tsx             โครงหน้าหลัง login (header + เมนู)
├── (app)/items/page.tsx · items/[id]/page.tsx · items/import/page.tsx
└── api/health/route.ts          liveness / readiness (?ready=1)

features/
├── auth/                     session.ts (verifySession) · action.ts (login/logout) · schema.ts · components/
├── shared/action-runner.ts   runAction(): ตรวจ session + transaction + แปลง error
└── items/                    ← feature ตัวอย่าง: copy รูปนี้ไปทำ feature ใหม่
    ├── action.ts                "use server" — ตรวจ session, ตรวจ input (zod), ทำงาน, refresh()
    ├── repository.ts            server-only — query ของหน้า, row lock
    ├── domain.ts                กฎล้วน ไม่มี I/O — label, สถานะที่เปลี่ยนได้, ลบได้ไหม
    ├── schema.ts                zod — form และ action ใช้ตัวเดียวกัน
    └── components/              UI ของ feature

components/ui/                ← primitive ที่ไม่รู้จักโดเมน: Button, form (Field/Input/Select/Textarea), toast
lib/                          ← ไม่มีกฎธุรกิจ: auth/ (token, password, cookie), action-result, format, cn
db/                           ← schema/ · enums.ts · migrations/ · seed.ts · config.ts
scripts/ops/                  ← migrate / create-user สำหรับ container (pnpm build:ops → dist/ops)
proxy.ts                      ← เช็ค cookie แบบ optimistic → /login
docs/architecture-rules.md    ← กฎเต็ม (layer, dependency, transaction, schema contract)
```

กฎทั้งหมดอยู่ใน [docs/architecture-rules.md](docs/architecture-rules.md) และ ESLint บังคับบางส่วนไว้แล้ว: ห้าม import จาก `app/`, ห้ามใช้ `_components`, `components/ui` / `lib` / `db` ห้าม import `features/`

## เพิ่ม feature ใหม่

1. ตาราง: `db/schema/<name>.ts` → export ใน `db/schema/index.ts` → `pnpm db:generate --name <change>` → ตรวจ SQL → `pnpm db:migrate`
2. enum ที่หน้าจอใช้ด้วย → `db/enums.ts`
3. สร้าง `features/<name>/` ตามรูปของ `items` (มีเฉพาะไฟล์ที่ต้องใช้)
   - งานง่าย (1–2 statement) เขียนใน action ได้เลย แม้จะมี transaction
   - แยก `service.ts` เมื่อ workflow ถูกเรียกจากหลายจุด (เช่น preview กับ confirm, action กับ route handler), ยาวเกิน ~60 บรรทัด หรือแตะ 4 ตารางขึ้นไปใน transaction เดียว — service รับ id ที่ตรวจแล้ว + `tx` ไม่ตรวจ session และไม่เรียก API ของ Next (ดู docs/architecture-rules.md §5)
4. หน้า: `app/(app)/<name>/page.tsx` — shell แบบ sync + ส่วนที่อ่าน session/params ใน `<Suspense>`
5. เมนู: เพิ่มลิงก์ใน `app/(app)/layout.tsx`

## ใช้กับ Claude Code

Claude อ่าน `CLAUDE.md` เองทุกครั้ง และ `CLAUDE.md` ชี้ไปที่กฎใน `docs/architecture-rules.md` — ไม่ติดตั้งอะไรเพิ่มก็ทำตามโครงนี้ได้

แนะนำให้ติดตั้ง skill `nextjs-structure` จาก [share-skill](https://github.com/pongsagon47/share-skill) เพิ่ม (ครั้งเดียวต่อเครื่อง ใช้ได้กับทุกโปรเจกต์ Next.js) — มีวิธีวางไฟล์, เพิ่มหน้า/mutation, ตัดสินใจ action vs service ละเอียดกว่า:

```bash
git clone https://github.com/pongsagon47/share-skill.git ~/share-skill && ~/share-skill/install.sh
```

`docs/architecture-rules.md` เป็นสำเนาจาก share-skill (`skills/nextjs-structure/references/architecture-rules.md`) — แก้กฎที่ต้นฉบับแล้ว copy มาทับ

## หมายเหตุ

- **เวลาเก็บเป็น UTC** ใน DB (Drizzle อ่าน/เขียน DATETIME เป็น UTC เสมอ) แสดงเป็นเวลาไทยด้วย `lib/format.ts`
- login ยังไม่มี rate limit — ระบบจริงควรเพิ่ม (เช่น Redis ต่อ IP) ใน `features/auth/action.ts`
