// طلاب وطالبات الصف الحقيقيين (الاسم الأول والأخير) على المنصة الحقيقية (Supabase).
//   npm run students:class
// الأسماء الموجودة أصلاً بتنترك. كلمات السر للجداد بتنكتب بملف إكسل:
//   .data/students-passwords.xlsx   (غير مرفوع على git: فيه كلمات سر)

import { randomInt } from "node:crypto";
import { mkdirSync } from "node:fs";
import bcrypt from "bcryptjs";
import ExcelJS from "exceljs";
import { createClient } from "@supabase/supabase-js";
import { sealWith } from "../lib/password-box";

process.loadEnvFile?.(".env.local");
const OUT = ".data/students-passwords.xlsx";

const MALES = [
  "احمد يعقوب",
  "اسامه عميره",
  "المقداد النموره",
  "حسن سلامه",
  "خالد مقبل",
  "طلال عطياني",
  "عادل عبدالله",
  "عبد الله ابو صلاح",
  "عمر قنديل",
  "غالب التميمي",
  "فارس العجارمه",
  "فهد الفايز",
  "محمد عبدالله",
  "محمد عطاالله",
  "محمد عياصره",
  "محمود العتال",
  "نارت المدني",
  "نور الدين المغربي",
];
const FEMALES = [
  "بانا الكردي",
  "تالا الفالح",
  "ترتيل نصار",
  "دانا فواخيري",
  "دانه مقبل",
  "رند الكردي",
  "رهف القريوتي",
  "ريتال الشيخ صالح",
  "ساره ابو سليم",
  "فاطمة خميس",
  "فرح الجهامنه",
  "لجين عواد",
  "لجين حامد",
  "لمار العتال",
  "ليان العكش",
  "لين الرشيدات",
  "ماسه الغثيان",
  "مرح عوده الله",
  "ميرا الشاعر",
  "نايا غزاله",
  "نور المظلوم",
  "هلا عماوي",
];

/** كلمة سر سهلة: 4 أرقام، مش متكررة (1111) ولا متسلسلة (1234، 4321)، ومختلفة لكل طالب */
function easyPasswords(n: number): string[] {
  const out = new Set<string>();
  while (out.size < n) {
    const p = String(randomInt(1000, 10000));
    const d = [...p].map(Number);
    const same = new Set(d).size === 1;
    const up = d.every((x, i) => i === 0 || x === d[i - 1] + 1);
    const down = d.every((x, i) => i === 0 || x === d[i - 1] - 1);
    if (!same && !up && !down) out.add(p);
  }
  return [...out];
}

async function main() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) throw new Error("SUPABASE_URL و SUPABASE_SECRET_KEY مطلوبين في .env.local");
  const sb = createClient(url, key, { auth: { persistSession: false } });

  const [{ data: existing, error }, { data: settings, error: e2 }] = await Promise.all([
    sb.from("students").select("gender, full_name"),
    sb.from("settings").select("male_link_code, female_link_code").eq("id", 1).single(),
  ]);
  if (error) throw new Error(error.message);
  if (e2) throw new Error(e2.message);
  const have = new Set(existing.map((s) => `${s.gender}|${s.full_name}`));

  const todo = [
    ...MALES.map((full_name) => ({ full_name, gender: "male" as const })),
    ...FEMALES.map((full_name) => ({ full_name, gender: "female" as const })),
  ].filter((r) => !have.has(`${r.gender}|${r.full_name}`));
  const skipped = MALES.length + FEMALES.length - todo.length;

  if (todo.length === 0) {
    console.log("كل الأسماء موجودة أصلاً. ما انضاف إشي.");
    return;
  }

  const passwords = easyPasswords(todo.length);
  const rows = todo.map((r, i) => ({ ...r, password: passwords[i] }));
  const { error: insErr } = await sb.from("students").insert(
    rows.map((r) => ({
      full_name: r.full_name,
      gender: r.gender,
      password_hash: bcrypt.hashSync(r.password, 10),
      // نسخة مشفّرة حتى يقدر المعلم يعرضها من لوحته
      password_enc: sealWith(new TextEncoder().encode(process.env.SESSION_SECRET!), r.password),
      active: true,
    })),
  );
  if (insErr) throw new Error(insErr.message);

  // ملف الإكسل: ورقة للطلاب وورقة للطالبات
  const base = (process.env.APP_URL || "").replace(/\/$/, "");
  const link = (code: string) => `${base}/s/${code}`;
  const wb = new ExcelJS.Workbook();
  wb.creator = "رُسوخ الإسلامية";
  for (const [gender, title, code] of [
    ["male", "الطلاب", settings.male_link_code],
    ["female", "الطالبات", settings.female_link_code],
  ] as const) {
    const ws = wb.addWorksheet(title, { views: [{ rightToLeft: true, state: "frozen", ySplit: 3 }] });
    ws.columns = [{ width: 6 }, { width: 28 }, { width: 16 }];
    ws.mergeCells("A1:C1");
    ws.getCell("A1").value = `رابط دخول ${title}: ${link(code)}`;
    ws.getCell("A1").font = { bold: true };
    ws.addRow([]);
    const head = ws.addRow(["#", "الاسم", "كلمة السر"]);
    head.font = { bold: true, color: { argb: "FFFFFFFF" } };
    head.eachCell((c) => (c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF13392F" } }));
    rows
      .filter((r) => r.gender === gender)
      .sort((a, b) => a.full_name.localeCompare(b.full_name, "ar"))
      .forEach((r, i) => {
        const row = ws.addRow([i + 1, r.full_name, r.password]);
        row.getCell(3).numFmt = "@";
        row.getCell(3).alignment = { horizontal: "center" };
        row.getCell(3).font = { bold: true, size: 13 };
      });
  }
  mkdirSync(".data", { recursive: true });
  await wb.xlsx.writeFile(OUT);

  const m = rows.filter((r) => r.gender === "male").length;
  console.log(`انضاف ${m} طالب و${rows.length - m} طالبة.${skipped ? ` (${skipped} اسم كان موجود وانترك)` : ""}`);
  console.log(`كلمات السر بالملف: ${OUT}`);
}

main().catch((e) => {
  console.error("فشل:", e.message);
  process.exit(1);
});
