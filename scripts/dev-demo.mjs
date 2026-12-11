// نسخة عرض ببيانات تجريبية (ملف .data محلي) على المنفذ 3001، بدون لمس Supabase.
import { spawn } from "node:child_process";

const child = spawn("npx", ["next", "dev", "-p", "3001"], {
  stdio: "inherit",
  shell: true,
  env: { ...process.env, DATA_SOURCE: "mock", NEXT_DIST_DIR: ".next-demo" },
});
child.on("exit", (code) => process.exit(code ?? 0));
