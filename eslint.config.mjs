import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

// Feature-first Layered Architecture (docs/architecture-rules.md)
// app/ มีแค่ route (page/layout/route) → UI/logic อยู่ใน features/<feature>/
const importPatterns = [
  { group: ["@/app/*"], message: "ห้าม import จาก app/ — ของที่ใช้ร่วมกันต้องอยู่ใน features/, components/ หรือ lib/" },
  { group: ["**/_components/*"], message: "ไม่ใช้ _components — วาง component ใน features/<feature>/components/" },
];

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  { rules: { "no-restricted-imports": ["error", { patterns: importPatterns }] } },
  {
    files: ["components/ui/**"],
    rules: {
      "no-restricted-imports": [
        "error",
        { patterns: [...importPatterns, { group: ["@/features/*"], message: "components/ui ต้องไม่รู้จักโดเมน" }] },
      ],
    },
  },
  {
    files: ["lib/**", "db/**"],
    rules: {
      "no-restricted-imports": [
        "error",
        { patterns: [...importPatterns, { group: ["@/features/*"], message: "lib/ และ db/ ต้องไม่ import features/" }] },
      ],
    },
  },
  globalIgnores([".next/**", "out/**", "build/**", "dist/**", "next-env.d.ts"]),
]);

export default eslintConfig;
