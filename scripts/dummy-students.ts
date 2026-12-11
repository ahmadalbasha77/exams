// طلاب وطالبات وهميين للتجربة على المنصة الحقيقية (Supabase).
//   npm run students:dummy             => إضافة 10 طلاب و10 طالبات (الأسماء الموجودة تُترك)
//   npm run students:dummy -- --remove => حذف كل الطلاب الوهميين مع محاولاتهم
// كلمات السر بتنكتب بملف .data/dummy-students.txt (غير مرفوع على git).

import { randomInt } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import bcrypt from "bcryptjs";
import { createClient } from "@supabase/supabase-js";

process.loadEnvFile?.(".env.local");
const MARK = "طالب وهمي للتجربة";
const OUT = ".data/dummy-students.txt";

const MALES = [
  "أحمد خالد العمري",
  "محمد سامي الزعبي",
  "عمر يوسف الخطيب",
  "يزن محمود الحسن",
  "ليث فراس العبادي",
  "عبد الله ماهر النجار",
  "حمزة علي القضاة",
  "زيد رامي الشوابكة",
  "مصطفى نادر الرواشدة",
  "إبراهيم طارق المومني",
];
const FEMALES = [
  "سارة أحمد المومني",
  "جنى خالد الرواشدة",
  "رهف علي الشريف",
  "تالا سامر الحياري",
  "لين محمد العتوم",
  "بيان يوسف الطراونة",
  "ملك عماد الخوالدة",
  "هبة فادي البطاينة",
  "نور حسام الجراح",
  "دانة وليد السرحان",
];

async function main() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) throw new Error("SUPABASE_URL و SUPABASE_SECRET_KEY مطلوبين في .env.local");
  const sb = createClient(url, key, { auth: { persistSession: false } });

  if (process.argv.includes("--remove")) {
    const { data, error } = await sb.from("students").delete().eq("notes", MARK).select("id");
    if (error) throw new Error(error.message);
    console.log(`انحذف ${data.length} طالب وهمي.`);
    return;
  }

  const { data: existing, error } = await sb.from("students").select("gender, full_name");
  if (error) throw new Error(error.message);
  const have = new Set(existing.map((s) => `${s.gender}|${s.full_name}`));

  const rows: { full_name: string; gender: "male" | "female"; password: string }[] = [];
  for (const [gender, names] of [["male", MALES], ["female", FEMALES]] as const) {
    for (const full_name of names) {
      if (!have.has(`${gender}|${full_name}`)) rows.push({ full_name, gender, password: String(randomInt(1000, 10000)) });
    }
  }
  if (rows.length === 0) {
    console.log("كل الطلاب الوهميين موجودين أصلاً.");
    return;
  }

  const { error: insErr } = await sb.from("students").insert(
    rows.map((r) => ({
      full_name: r.full_name,
      gender: r.gender,
      password_hash: bcrypt.hashSync(r.password, 10),
      active: true,
      notes: MARK,
    })),
  );
  if (insErr) throw new Error(insErr.message);

  mkdirSync(".data", { recursive: true });
  const lines = rows.map((r) => `${r.gender === "male" ? "طالب" : "طالبة"}\t${r.full_name}\t${r.password}`);
  writeFileSync(OUT, `الجنس\tالاسم\tكلمة السر\n${lines.join("\n")}\n`, { flag: "a" });
  console.log(`انضاف ${rows.length} طالب وهمي. كلمات السر بالملف ${OUT}`);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
