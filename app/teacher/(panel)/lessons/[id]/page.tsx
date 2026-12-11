import { notFound } from "next/navigation";
import { repo } from "@/lib/data";
import { deleteLessonAction, deleteQuestionAction, saveLessonAction, saveQuestionAction } from "@/app/actions/teacher";
import { ActionForm, ConfirmButton, SubmitButton } from "@/components/forms";
import { Empty, Field, Input, PageHeader, Panel, cx } from "@/components/ui";
import { QuestionFields } from "./question-fields";

const LETTERS = ["أ", "ب", "ج", "د"];

export default async function LessonPage({ params }: PageProps<"/teacher/lessons/[id]">) {
  const { id } = await params;
  const [lesson, questions] = await Promise.all([repo.getLesson(id), repo.listQuestions({ lessonId: id })]);
  if (!lesson) notFound();

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader title={lesson.title} sub={`${lesson.unit ? lesson.unit + "، " : ""}${questions.length} سؤال`} />

      <div className="space-y-6">
        <Panel title="إضافة سؤال واحد">
          <ActionForm action={saveQuestionAction} className="space-y-3">
            <input type="hidden" name="lessonId" value={lesson.id} />
            <QuestionFields prefix="new" />
            <SubmitButton>إضافة السؤال</SubmitButton>
          </ActionForm>
        </Panel>

        <Panel title={`أسئلة الدرس (${questions.length})`}>
          {questions.length === 0 ? (
            <Empty>لا توجد أسئلة في هذا الدرس بعد.</Empty>
          ) : (
            <ol className="space-y-2">
              {questions.map((q, i) => (
                <li key={q.id}>
                  <details className="group rounded-lg border border-line">
                    <summary className="flex cursor-pointer list-none items-start gap-3 px-4 py-3 hover:bg-ink-50/40">
                      <span className="tabular mt-0.5 text-sm text-muted">{i + 1}.</span>
                      <div className="min-w-0 flex-1">
                        <p className="font-naskh text-lg">{q.text}</p>
                        <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm">
                          {q.options.map((o, oi) => (
                            <span key={oi} className={cx(oi === q.correctIndex ? "font-semibold text-good" : "text-muted")}>
                              {LETTERS[oi]}) {o}
                            </span>
                          ))}
                        </div>
                      </div>
                      <span className="text-xs text-ink group-open:hidden">تعديل</span>
                    </summary>
                    <div className="border-t border-line p-4">
                      <ActionForm action={saveQuestionAction} className="space-y-3">
                        <input type="hidden" name="id" value={q.id} />
                        <input type="hidden" name="lessonId" value={lesson.id} />
                        <QuestionFields q={q} prefix={q.id} />
                        <SubmitButton size="sm">حفظ السؤال</SubmitButton>
                      </ActionForm>
                      <ActionForm action={deleteQuestionAction} className="mt-3 border-t border-line pt-3">
                        <input type="hidden" name="id" value={q.id} />
                        <ConfirmButton variant="danger" size="sm" message="حذف هذا السؤال نهائياً؟">
                          حذف السؤال
                        </ConfirmButton>
                      </ActionForm>
                    </div>
                  </details>
                </li>
              ))}
            </ol>
          )}
        </Panel>

        <Panel title="بيانات الدرس">
          <ActionForm action={saveLessonAction} className="grid gap-3 sm:grid-cols-[1fr_1fr_120px_auto] sm:items-end">
            <input type="hidden" name="id" value={lesson.id} />
            <Field label="العنوان">
              <Input name="title" defaultValue={lesson.title} required />
            </Field>
            <Field label="الوحدة">
              <Input name="unit" defaultValue={lesson.unit ?? ""} />
            </Field>
            <Field label="الترتيب">
              <Input name="sortOrder" type="number" defaultValue={lesson.sortOrder} />
            </Field>
            <SubmitButton variant="secondary">حفظ</SubmitButton>
          </ActionForm>
          <ActionForm action={deleteLessonAction} className="mt-4 border-t border-line pt-4">
            <input type="hidden" name="id" value={lesson.id} />
            <ConfirmButton variant="danger" size="sm" message="حذف الدرس؟ يجب أن يكون خالياً من الأسئلة.">
              حذف الدرس
            </ConfirmButton>
          </ActionForm>
        </Panel>
      </div>
    </div>
  );
}
