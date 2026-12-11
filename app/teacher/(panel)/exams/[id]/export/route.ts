import { isTeacher } from "@/lib/auth";
import { examWorkbook, workbookResponse } from "@/lib/services/excel";

export async function GET(_req: Request, ctx: RouteContext<"/teacher/exams/[id]/export">) {
  if (!(await isTeacher())) return new Response("غير مصرح", { status: 401 });
  const { id } = await ctx.params;
  const result = await examWorkbook(id);
  if (!result) return new Response("الاختبار غير موجود", { status: 404 });
  return workbookResponse(result.wb, result.filename);
}
