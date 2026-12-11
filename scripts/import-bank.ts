// إدخال بنك الأسئلة (data/bank/semester1.txt) إلى Supabase.
//   npm run bank:check                   => فحص البنك وعرض ملخص بدون إدخال
//   npm run bank:import                  => إدخال الدروس الناقصة فقط (الدروس الموجودة بنفس العنوان تُترك)
//   npm run bank:import -- --replace     => حذف كل الدروس والأسئلة ثم الإدخال (مسموح فقط إذا ما في اختبارات)

import { createClient } from "@supabase/supabase-js";
import { loadBank } from "../lib/data/bank";

process.loadEnvFile?.(".env.local");
const args = process.argv.slice(2);

async function main() {
  const bank = loadBank();
  const total = bank.reduce((s, l) => s + l.questions.length, 0);
  bank.forEach((l, i) =>
    console.log(`${String(i + 1).padStart(2)}. [${l.unit}] ${l.title}: ${l.questions.length} سؤال، ${l.questions.filter((q) => q.explanation).length} توضيح`),
  );
  console.log(`المجموع: ${bank.length} درس، ${total} سؤال`);
  if (args.includes("--check")) return;

  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) throw new Error("SUPABASE_URL و SUPABASE_SECRET_KEY مطلوبين في .env.local");
  const sb = createClient(url, key, { auth: { persistSession: false } });

  if (args.includes("--replace")) {
    const { count, error } = await sb.from("exams").select("id", { count: "exact", head: true });
    if (error) throw new Error(error.message);
    if (count) throw new Error(`في ${count} اختبار مرتبط بالأسئلة الحالية. احذفهم أولاً أو شغّل بدون --replace.`);
    const q = await sb.from("questions").delete().not("id", "is", null);
    if (q.error) throw new Error(q.error.message);
    const l = await sb.from("lessons").delete().not("id", "is", null);
    if (l.error) throw new Error(l.error.message);
    console.log("✓ حُذفت الدروس والأسئلة القديمة");
  }

  const { data: existing, error } = await sb.from("lessons").select("title, sort_order");
  if (error) throw new Error(error.message);
  const have = new Set(existing.map((r) => r.title));
  const base = existing.reduce((m, r) => Math.max(m, r.sort_order), 0);

  let added = 0;
  for (const [i, lesson] of bank.entries()) {
    if (have.has(lesson.title)) {
      console.log(`- موجود مسبقاً: ${lesson.title}`);
      continue;
    }
    const { data: row, error: le } = await sb
      .from("lessons")
      .insert({ title: lesson.title, unit: lesson.unit, sort_order: base + i + 1 })
      .select("id")
      .single();
    if (le) throw new Error(`${lesson.title}: ${le.message}`);
    // created_at متدرج حتى يبقى ترتيب الأسئلة نفس ترتيب الملف
    const t0 = Date.now() + i * 1000;
    const { error: qe } = await sb.from("questions").insert(
      lesson.questions.map((q, qi) => ({
        lesson_id: row.id,
        text: q.text,
        options: q.options,
        correct_index: q.correctIndex,
        explanation: q.explanation,
        created_at: new Date(t0 + qi).toISOString(),
      })),
    );
    if (qe) throw new Error(`${lesson.title}: ${qe.message}`);
    added++;
    console.log(`✓ ${lesson.title}`);
  }
  console.log(`تم: أُضيف ${added} درس`);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
