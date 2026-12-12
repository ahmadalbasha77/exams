import "server-only";
import ExcelJS from "exceljs";
import bcrypt from "bcryptjs";
import { openPassword } from "@/lib/secret-box";
import { repo } from "@/lib/data";
import { formatDate, formatDateTime, formatDuration } from "@/lib/time";
import { examResults, studentsOverview } from "./stats";
import { examPhase, officialAttempt, percent } from "./exams";

const HEADER_FILL: ExcelJS.Fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF13392F" } };

function styleHeader(row: ExcelJS.Row) {
  row.font = { bold: true, color: { argb: "FFFFFFFF" } };
  row.fill = HEADER_FILL;
  row.alignment = { vertical: "middle", horizontal: "center" };
  row.height = 22;
}

function newBook() {
  const wb = new ExcelJS.Workbook();
  wb.creator = "رُسوخ الإسلامية";
  wb.created = new Date();
  return wb;
}

const sheet = (wb: ExcelJS.Workbook, name: string) =>
  wb.addWorksheet(name, { views: [{ rightToLeft: true, state: "frozen", ySplit: 1 }] });

/** كشف علامات اختبار واحد */
export async function examWorkbook(examId: string) {
  const data = await examResults(examId);
  if (!data) return null;
  const wb = newBook();
  const ws = sheet(wb, "كشف العلامات");
  ws.columns = [
    { header: "الترتيب", key: "rank", width: 9 },
    { header: "اسم الطالب", key: "name", width: 30 },
    { header: "الجنس", key: "gender", width: 9 },
    { header: "العلامة", key: "score", width: 10 },
    { header: "من", key: "total", width: 8 },
    { header: "النسبة %", key: "pct", width: 10 },
    { header: "الحالة", key: "status", width: 12 },
    { header: "وقت التسليم", key: "submitted", width: 22 },
    { header: "المدة (دقيقة)", key: "duration", width: 13 },
    { header: "عدد المحاولات", key: "attempts", width: 13 },
  ];
  styleHeader(ws.getRow(1));
  for (const r of data.rows) {
    const row = ws.addRow({
      rank: r.rank ?? "",
      name: r.student.fullName,
      gender: r.student.gender === "male" ? "ذكر" : "أنثى",
      score: r.score ?? "",
      total: r.total ?? data.exam.questionIds.length,
      pct: r.percent ?? "",
      status: r.status === "submitted" ? "سلّم" : r.status === "in_progress" ? "يقدم الآن" : "لم يدخل",
      submitted: r.official?.submittedAt ? formatDateTime(r.official.submittedAt) : "",
      duration: r.durationMs ? formatDuration(r.durationMs) : "",
      attempts: r.attempts.length,
    });
    if (r.status === "absent") row.font = { color: { argb: "FFA8322A" } };
  }
  ws.addRow([]);
  const s = data.summary;
  ws.addRow(["", "المتوسط", "", "", "", s.average ?? ""]).font = { bold: true };
  ws.addRow(["", "سلّموا", s.submitted, "من", s.total]).font = { bold: true };
  ws.addRow(["", "لم يدخلوا", s.absent]).font = { bold: true };

  const qs = sheet(wb, "تحليل الأسئلة");
  qs.columns = [
    { header: "السؤال", key: "text", width: 70 },
    { header: "أجابوا", key: "answered", width: 10 },
    { header: "صحيحة", key: "correct", width: 10 },
    { header: "نسبة الصحيح %", key: "rate", width: 15 },
  ];
  styleHeader(qs.getRow(1));
  for (const q of data.questionStats) {
    qs.addRow({
      text: q.question.text,
      answered: q.answered,
      correct: q.correct,
      rate: q.rate === null ? "" : Math.round(q.rate * 100),
    });
  }
  return { wb, filename: `${data.exam.title} - ${formatDate(data.exam.startsAt)}.xlsx` };
}

/** الكشف الشامل: كل الطلاب × كل الاختبارات */
export async function allResultsWorkbook() {
  const [settings, exams, attempts, overview] = await Promise.all([
    repo.getSettings(),
    repo.listExams(),
    repo.listAttempts(),
    studentsOverview(),
  ]);
  const past = exams
    .filter((e) => e.published && examPhase(e) !== "upcoming")
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  const wb = newBook();
  const ws = sheet(wb, "الكشف الشامل");
  ws.columns = [
    { header: "الترتيب العام", key: "rank", width: 12 },
    { header: "اسم الطالب", key: "name", width: 30 },
    { header: "الجنس", key: "gender", width: 9 },
    ...past.map((e) => ({ header: `${e.title}\n${formatDate(e.startsAt)}`, key: e.id, width: 16 })),
    { header: "عدد الاختبارات", key: "count", width: 13 },
    { header: "المعدل %", key: "avg", width: 11 },
  ];
  styleHeader(ws.getRow(1));
  ws.getRow(1).height = 44;
  ws.getRow(1).alignment = { wrapText: true, vertical: "middle", horizontal: "center" };

  const rows = [...overview.rows].sort((a, b) => (a.overallRank ?? 9999) - (b.overallRank ?? 9999));
  for (const r of rows) {
    const mine = attempts.filter((a) => a.studentId === r.student.id);
    const values: Record<string, string | number> = {
      rank: r.overallRank ?? "",
      name: r.student.fullName,
      gender: r.student.gender === "male" ? "ذكر" : "أنثى",
      count: r.examsTaken,
      avg: r.average ?? "",
    };
    for (const e of past) {
      const off = officialAttempt(mine.filter((a) => a.examId === e.id), settings.retakePolicy);
      values[e.id] = off ? percent(off) : examPhase(e) === "closed" ? "غائب" : "";
    }
    ws.addRow(values);
  }
  return { wb, filename: `الكشف الشامل - ${formatDate(new Date().toISOString())}.xlsx` };
}

/** أسماء الطلاب مع كلمات السر: ورقة للطلاب وورقة للطالبات، وبأول كل ورقة رابط الدخول */
export async function passwordsWorkbook(origin: string) {
  const [students, settings] = await Promise.all([repo.listStudents(), repo.getSettings()]);
  const wb = newBook();
  for (const [gender, title, code] of [
    ["male", "الطلاب", settings.maleLinkCode],
    ["female", "الطالبات", settings.femaleLinkCode],
  ] as const) {
    const ws = wb.addWorksheet(title, { views: [{ rightToLeft: true, state: "frozen", ySplit: 3 }] });
    ws.columns = [{ width: 6 }, { width: 30 }, { width: 14 }, { width: 12 }];
    const link = ws.addRow([`رابط دخول ${title}:`, `${origin}/s/${code}`]);
    link.font = { bold: true };
    ws.mergeCells(link.number, 2, link.number, 4);
    ws.addRow([]);
    styleHeader(ws.addRow(["#", "الاسم", "كلمة السر", "الحالة"]));

    const list = students
      .filter((st) => st.gender === gender)
      .sort((a, b) => a.fullName.localeCompare(b.fullName, "ar"));
    for (const [i, st] of list.entries()) {
      const plain = openPassword(st.passwordEnc);
      // نتأكد إنها كلمة السر الفعلية (مش نسخة قديمة) قبل ما نكتبها
      const valid = plain !== null && (await bcrypt.compare(plain, st.passwordHash));
      const row = ws.addRow([i + 1, st.fullName, valid ? plain : "غير محفوظة", st.active ? "فعّال" : "موقوف"]);
      row.getCell(3).alignment = { horizontal: "center" };
      row.getCell(3).numFmt = "@";
      if (!valid) row.getCell(3).font = { color: { argb: "FFB42318" }, italic: true };
      if (!st.active) row.font = { color: { argb: "FF8A9690" } };
    }
  }
  return { wb, filename: `كلمات سر الطلاب - ${formatDate(new Date().toISOString())}.xlsx` };
}

export async function workbookResponse(wb: ExcelJS.Workbook, filename: string) {
  const buffer = await wb.xlsx.writeBuffer();
  return new Response(buffer as ArrayBuffer, {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="export.xlsx"; filename*=UTF-8''${encodeURIComponent(filename)}`,
      "Cache-Control": "no-store",
    },
  });
}
