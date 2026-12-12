import { headers } from "next/headers";
import { isTeacher } from "@/lib/auth";
import { passwordsWorkbook, workbookResponse } from "@/lib/services/excel";

/** ملف Excel بأسماء الطلاب وكلمات السر (للمعلم بس) */
export async function GET() {
  if (!(await isTeacher())) return new Response("غير مصرح", { status: 401 });
  const h = await headers();
  const origin =
    process.env.APP_URL?.replace(/\/$/, "") ||
    `${h.get("x-forwarded-proto") ?? "http"}://${h.get("x-forwarded-host") ?? h.get("host")}`;
  const { wb, filename } = await passwordsWorkbook(origin);
  const res = await workbookResponse(wb, filename);
  // ملف فيه كلمات سر: ما بينحفظ بأي كاش
  res.headers.set("Cache-Control", "no-store, private");
  return res;
}
