import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // كل الصفحات خاصة بالمستخدم (جلسات) فما في داعي لـ Cache Components
  cacheComponents: false,
  // نسخة العرض التجريبية (npm run dev:demo) تشتغل بمجلد بناء منفصل حتى ما تتعارض مع الأصلية
  distDir: process.env.NEXT_DIST_DIR || ".next",
  // التطوير فقط: السماح بفتح نسخة العرض من 127.0.0.1 (كوكيز منفصلة عن localhost)
  allowedDevOrigins: ["127.0.0.1"],
  serverExternalPackages: ["exceljs"],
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
