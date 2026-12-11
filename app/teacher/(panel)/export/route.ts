import { isTeacher } from "@/lib/auth";
import { allResultsWorkbook, workbookResponse } from "@/lib/services/excel";

export async function GET() {
  if (!(await isTeacher())) return new Response("غير مصرح", { status: 401 });
  const { wb, filename } = await allResultsWorkbook();
  return workbookResponse(wb, filename);
}
