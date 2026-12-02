import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV === "development";
// โหมด direct: browser เรียก backend ตรง → ต้องอนุญาต origin ของ backend ใน connect-src
const directApiOrigin =
  process.env.NEXT_PUBLIC_API_MODE === "direct" && process.env.NEXT_PUBLIC_API_URL ? new URL(process.env.NEXT_PUBLIC_API_URL).origin : "";

// CSP แบบไม่ใช้ nonce (nonce บังคับทุกหน้าเป็น dynamic → เสีย static shell ของ cacheComponents)
// - 'unsafe-inline' (script): Next.js ใส่ inline script ตอน hydrate
// - 'unsafe-eval' เฉพาะ dev: React ใช้ eval สร้าง error stack ฝั่ง server
// - upgrade-insecure-requests ไม่ใส่ตอน dev: เปิดผ่าน http://<LAN IP> แล้ว asset จะถูกบังคับเป็น https
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  `connect-src 'self'${directApiOrigin ? ` ${directApiOrigin}` : ""}`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  ...(isDev ? [] : ["upgrade-insecure-requests"]),
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()" },
  // ห้ามใช้ no-referrer: เบราว์เซอร์จะส่ง Origin: null ตอน POST แล้ว Next.js ปฏิเสธ Server Actions
  { key: "Referrer-Policy", value: "same-origin" },
];

const nextConfig: NextConfig = {
  // image สำหรับ Docker/k8s: .next/standalone มี server.js + node_modules เท่าที่ใช้
  output: "standalone",
  poweredByHeader: false,
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
  async redirects() {
    return [{ source: "/", destination: "/items", permanent: false }];
  },
  // กัน version skew ตอน rolling update (หลาย pod คนละ version) — CI ส่ง image tag มาตอน build
  deploymentId: process.env.NEXT_DEPLOYMENT_ID || undefined,
  cacheComponents: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
