import { NextResponse, type NextRequest } from "next/server";

/**
 * فصل لوحة المعلم عن موقع الطلاب حسب النطاق (الدومين).
 *
 * عند ضبط TEACHER_HOST (مثلاً admin.example.com):
 *   - لوحة المعلم (/teacher) تفتح على هذا النطاق فقط، وعلى نطاق الطلاب ترجع "غير موجود".
 *   - صفحات الطلاب ما بتفتح على نطاق المعلم.
 * بدون TEACHER_HOST (التطوير المحلي) كل شي يعمل على نفس العنوان.
 *
 * هذه طبقة إضافية فقط: كل صفحة وكل عملية للمعلم تتحقق من جلسة المعلم على الخادم بكل الأحوال.
 */
export function proxy(req: NextRequest) {
  const teacherHost = process.env.TEACHER_HOST?.toLowerCase();
  const host = (req.headers.get("x-forwarded-host") ?? req.headers.get("host") ?? "").toLowerCase().split(":")[0];
  const path = req.nextUrl.pathname;
  const isTeacherPath = path === "/teacher" || path.startsWith("/teacher/");

  if (teacherHost) {
    const onTeacherHost = host === teacherHost;
    if (isTeacherPath && !onTeacherHost) return notFound();
    if (!isTeacherPath && onTeacherHost) {
      return path === "/" ? NextResponse.redirect(new URL("/teacher", req.url)) : notFound();
    }
  }

  const res = NextResponse.next();
  // لوحة المعلم وروابط الدخول ما بتنفهرس بمحركات البحث
  if (isTeacherPath || path.startsWith("/s/")) res.headers.set("X-Robots-Tag", "noindex, nofollow");
  res.headers.set("X-Frame-Options", "DENY");
  res.headers.set("Referrer-Policy", "same-origin");
  return res;
}

function notFound() {
  return new NextResponse("غير موجود", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8" } });
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
