// تحويل نص ملصوق إلى أسئلة اختيار من متعدد.
// الصيغة المدعومة (مرنة):
//
//   1) نص السؤال
//   أ) الخيار الأول
//   ب) الخيار الثاني *        <- النجمة تحدد الإجابة الصحيحة
//   ج) الخيار الثالث
//   د) الخيار الرابع
//   الإجابة: ب                <- أو سطر الإجابة بدل النجمة
//   (توضيح اختياري بين قوسين)  <- يظهر للطالب بمراجعة الإجابات
//
// ترقيم السؤال: 1) 1. 1- س1: س1)   الخيارات: أ ب ج د / a b c d / 1 2 3 4
// علامة الصح: * أو ✓ أو ✅ بعد الخيار. ويجوز كتابة الخيارات الأربعة بسطر واحد:
//   أ) القناعة ب) الرضا ج) الشكر ✅ د) التوكل

export interface ParsedQuestion {
  text: string;
  options: [string, string, string, string];
  correctIndex: number | null;
  explanation: string | null;
}

export interface ParseResult {
  questions: ParsedQuestion[];
  errors: { block: number; message: string; snippet: string }[];
}

const OPTION_LETTERS: Record<string, number> = {
  أ: 0, ا: 0, إ: 0, ب: 1, ج: 2, د: 3,
  a: 0, b: 1, c: 2, d: 3, A: 0, B: 1, C: 2, D: 3,
  "1": 0, "2": 1, "3": 2, "4": 3, "١": 0, "٢": 1, "٣": 2, "٤": 3,
};

const OPTION_RE = /^\s*[(\[]?\s*([أاإبجدabcdABCD]|[1-4١-٤])\s*[)\].\-:]\s*(.+)$/;
const QUESTION_RE = /^\s*(?:س\s*)?(?:[0-9٠-٩]+)\s*[)\].\-:]\s*(.+)$/;
const ANSWER_RE = /^\s*(?:الإجابة|الاجابة|الجواب|الإجابة الصحيحة|الاجابة الصحيحة|answer)\s*[:：\-]?\s*\(?\s*([أاإبجدabcdABCD]|[1-4١-٤])\s*\)?/i;
const STAR_RE = /\s*(?:[*✓✔]|✅️?)\s*$|^\s*(?:[*✓✔]|✅️?)\s*/u;
// سطر توضيح بعد الخيارات: (....)
const NOTE_RE = /^\s*[(（](.+)[)）]\s*$/;
// خيارات مكتوبة بسطر واحد: نفصلها قبل كل "ب) " و"ج) " و"د) "
const INLINE_SPLIT_RE = /\s+(?=[بجد]\)\s)/;

function expandInlineOptions(lines: string[]): string[] {
  return lines.flatMap((line) => (/^\s*[أاإ]\)\s/.test(line) ? line.split(INLINE_SPLIT_RE) : [line]));
}

export function parseQuestions(raw: string): ParseResult {
  const lines = expandInlineOptions(raw.replace(/\r/g, "").split("\n"));
  const blocks: string[][] = [];
  let cur: string[] = [];
  let optionsSeen = 0;

  const flush = () => {
    if (cur.some((l) => l.trim())) blocks.push(cur);
    cur = [];
    optionsSeen = 0;
  };

  for (const line of lines) {
    if (!line.trim()) {
      // سطر فاضي بعد 4 خيارات = نهاية سؤال
      if (optionsSeen >= 4) flush();
      continue;
    }
    if (ANSWER_RE.test(line)) {
      // سطر الإجابة يتبع السؤال الحالي (أو السابق إذا جاء بعد سطر فاضي)
      if (cur.length === 0 && blocks.length > 0) blocks[blocks.length - 1].push(line);
      else cur.push(line);
      continue;
    }
    // توضيح بين قوسين بعد الخيارات يتبع نفس السؤال
    if (NOTE_RE.test(line) && (optionsSeen >= 4 || (cur.length === 0 && blocks.length > 0))) {
      if (cur.length === 0) blocks[blocks.length - 1].push(line);
      else cur.push(line);
      continue;
    }
    // أي سطر بعد 4 خيارات = بداية سؤال جديد
    if (optionsSeen >= 4) flush();
    if (cur.length > 0 && OPTION_RE.test(line)) optionsSeen++;
    cur.push(line);
  }
  flush();

  const result: ParseResult = { questions: [], errors: [] };
  blocks.forEach((block, bi) => {
    const textLines: string[] = [];
    const options: string[] = [];
    let correct: number | null = null;
    const notes: string[] = [];

    for (const line of block) {
      const note = options.length === 4 ? line.match(NOTE_RE) : null;
      if (note) {
        notes.push(note[1].trim());
        continue;
      }
      const ans = line.match(ANSWER_RE);
      if (ans) {
        correct = OPTION_LETTERS[ans[1]] ?? null;
        continue;
      }
      const opt = textLines.length > 0 ? line.match(OPTION_RE) : null;
      if (opt && options.length < 4) {
        let text = opt[2].trim();
        if (STAR_RE.test(text)) {
          correct = options.length;
          text = text.replace(STAR_RE, "").trim();
        }
        options.push(text);
        continue;
      }
      if (options.length === 0) {
        const q = textLines.length === 0 ? line.match(QUESTION_RE) : null;
        textLines.push((q ? q[1] : line).trim());
      }
    }

    const snippet = block.join(" ").slice(0, 60);
    if (textLines.length === 0) {
      result.errors.push({ block: bi + 1, message: "لم يُعثر على نص السؤال", snippet });
      return;
    }
    if (options.length !== 4) {
      result.errors.push({ block: bi + 1, message: `السؤال فيه ${options.length} خيارات بدل 4`, snippet });
      return;
    }
    result.questions.push({
      text: textLines.join("\n"),
      options: options as ParsedQuestion["options"],
      correctIndex: correct,
      explanation: notes.length ? notes.join("\n") : null,
    });
  });
  return result;
}
