import { Field, Input, Textarea } from "@/components/ui";
import type { Question } from "@/lib/data";

const LETTERS = ["أ", "ب", "ج", "د"];

/** حقول السؤال المشتركة بين الإضافة والتعديل */
export function QuestionFields({ q, prefix }: { q?: Question; prefix: string }) {
  return (
    <div className="space-y-3">
      <Field label="نص السؤال">
        <Textarea name="text" rows={2} defaultValue={q?.text} required className="font-naskh text-lg" />
      </Field>
      <fieldset>
        <legend className="mb-1.5 text-sm font-medium">الخيارات (اختر الصحيح)</legend>
        <div className="space-y-2">
          {[0, 1, 2, 3].map((i) => (
            <label key={i} className="flex items-center gap-3">
              <input
                type="radio"
                name="correctIndex"
                value={i}
                defaultChecked={q?.correctIndex === i}
                required
                aria-label={`الخيار ${LETTERS[i]} هو الصحيح`}
                className="h-4 w-4 accent-[var(--color-good)]"
                id={`${prefix}-c${i}`}
              />
              <span className="w-4 text-sm font-semibold text-muted">{LETTERS[i]}</span>
              <Input name={`option${i}`} defaultValue={q?.options[i]} required className="font-naskh" />
            </label>
          ))}
        </div>
      </fieldset>
      <Field label="شرح الإجابة" hint="اختياري، يظهر للطالب عند المراجعة">
        <Input name="explanation" defaultValue={q?.explanation ?? ""} />
      </Field>
    </div>
  );
}
