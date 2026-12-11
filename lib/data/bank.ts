// بنك الأسئلة الجاهز (data/bank/*.txt): كل درس يبدأ بسطر "## الوحدة | عنوان الدرس"
// والأسئلة بنفس صيغة اللصق في صفحة الدرس.

import { readFileSync } from "node:fs";
import path from "node:path";
import { parseQuestions, type ParsedQuestion } from "../services/parse-questions";

export interface BankLesson {
  unit: string;
  title: string;
  questions: (ParsedQuestion & { correctIndex: number })[];
}

// البنك بيُقرأ بس وقت تعبئة البيانات التجريبية أو سكربت الاستيراد، مش بالموقع الحقيقي (Supabase)،
// فبنحكي لـ Turbopack ما يتتبّع المسار، وإلا بيضمّ المشروع كله لملفات السيرفر.
export const BANK_FILE = path.join(/* turbopackIgnore: true */ process.cwd(), "data", "bank", "semester1.txt");

/** يقرأ البنك ويتأكد إن كل سؤال فيه 4 خيارات وإجابة صحيحة وحدة. يرمي خطأ مفصّل إذا في مشكلة. */
export function loadBank(file = BANK_FILE): BankLesson[] {
  const raw = readFileSync(/* turbopackIgnore: true */ file, "utf8").replace(/\r/g, "");
  const sections = raw.split(/^## /m).slice(1);
  const problems: string[] = [];

  const lessons = sections.map((section) => {
    const [header, ...rest] = section.split("\n");
    const [unit, title] = header.split("|").map((s) => s.trim());
    const body = rest.join("\n");
    const parsed = parseQuestions(body);

    parsed.errors.forEach((e) => problems.push(`${title}: سؤال ${e.block}: ${e.message} (${e.snippet})`));
    // كل سؤال لازم يكون فيه علامة صح وحدة بالضبط
    body
      .split(/\n(?=\s*[0-9٠-٩]+\s*[-)\].:])/)
      .filter((b) => b.trim())
      .forEach((b, i) => {
        const marks = (b.match(/✅/g) ?? []).length;
        if (marks !== 1) problems.push(`${title}: سؤال ${i + 1}: فيه ${marks} علامة صح`);
      });
    parsed.questions.forEach((q, i) => {
      if (q.correctIndex === null) problems.push(`${title}: سؤال ${i + 1}: بدون إجابة صحيحة`);
    });

    return { unit, title, questions: parsed.questions as BankLesson["questions"] };
  });

  if (problems.length) throw new Error(`مشاكل في بنك الأسئلة:\n${problems.join("\n")}`);
  return lessons;
}
