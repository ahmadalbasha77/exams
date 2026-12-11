"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { saveAnswersAction, submitExamAction } from "@/app/actions/student";
import { Octagram } from "@/components/octagram";
import { Button, cx } from "@/components/ui";
import { ArrowNextIcon, ArrowPrevIcon, ClockIcon, FlagIcon, GridIcon, XIcon } from "@/components/icons";
import { formatDuration } from "@/lib/time";

type ClientQuestion = { id: string; text: string; options: { index: number; text: string }[] };

const LETTERS = ["أ", "ب", "ج", "د"];

export function ExamRunner({
  attemptId,
  title,
  questions,
  initialAnswers,
  initialSeq,
  deadline,
  serverNow,
}: {
  attemptId: string;
  title: string;
  questions: ClientQuestion[];
  initialAnswers: Record<string, number>;
  initialSeq: number;
  deadline: string;
  serverNow: string;
}) {
  const router = useRouter();
  const storageKey = `attempt:${attemptId}`;
  const deadlineMs = Date.parse(deadline);

  const [answers, setAnswers] = useState<Record<string, number>>(initialAnswers);
  const [current, setCurrent] = useState(0);
  const [flags, setFlags] = useState<Record<string, boolean>>({});
  const [now, setNow] = useState<number | null>(null);
  const [saveState, setSaveState] = useState<"saved" | "saving" | "error">("saved");
  const [confirming, setConfirming] = useState(false);
  const [mapOpen, setMapOpen] = useState(false);
  const [submitting, startSubmit] = useTransition();

  const answersRef = useRef(answers);
  const seq = useRef(initialSeq);
  const skew = useRef(0);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const submittedRef = useRef(false);
  const saveRef = useRef<() => void>(() => {});

  // ---------- الساعة (مضبوطة على وقت الخادم) ----------
  useEffect(() => {
    skew.current = Date.parse(serverNow) - Date.now();
    const tick = () => setNow(Date.now() + skew.current);
    const first = setTimeout(tick, 0);
    const timer = setInterval(tick, 1000);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [serverNow]);

  // ---------- الحفظ التلقائي ----------
  const save = useCallback(async () => {
    if (submittedRef.current) return;
    const mySeq = ++seq.current;
    const snapshot = answersRef.current;
    try {
      localStorage.setItem(storageKey, JSON.stringify({ answers: snapshot, seq: mySeq }));
    } catch {}
    setSaveState("saving");
    const res = await saveAnswersAction(attemptId, snapshot, mySeq).catch(() => ({ ok: false, expired: false }));
    if ("expired" in res && res.expired) {
      submittedRef.current = true;
      router.replace(`/student/result/${attemptId}`);
      return;
    }
    if (mySeq !== seq.current) return; // في حفظ أحدث
    if (res.ok) setSaveState("saved");
    else {
      setSaveState("error");
      saveTimer.current = setTimeout(() => saveRef.current(), 5000); // إعادة المحاولة
    }
  }, [attemptId, router, storageKey]);

  useEffect(() => {
    saveRef.current = save;
  }, [save]);

  const scheduleSave = useCallback(() => {
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(save, 400);
  }, [save]);

  // استرجاع إجابات محفوظة على الجهاز ولم تصل للخادم (انقطاع إنترنت ثم تحديث الصفحة)
  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      if (!raw) return;
      const local = JSON.parse(raw) as { answers: Record<string, number>; seq: number };
      if (local.seq > seq.current) {
        answersRef.current = { ...answersRef.current, ...local.answers };
        setAnswers(answersRef.current);
        seq.current = local.seq - 1;
        scheduleSave();
      }
    } catch {}
  }, [storageKey, scheduleSave]);

  useEffect(() => () => {
    if (saveTimer.current) clearTimeout(saveTimer.current);
  }, []);

  const choose = (qid: string, index: number) => {
    if (submittedRef.current) return;
    answersRef.current = { ...answersRef.current, [qid]: index };
    setAnswers(answersRef.current);
    scheduleSave();
  };

  // ---------- التسليم ----------
  const submit = useCallback(() => {
    if (submittedRef.current) return;
    submittedRef.current = true;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    startSubmit(async () => {
      try {
        localStorage.removeItem(storageKey);
      } catch {}
      await submitExamAction(attemptId, answersRef.current, ++seq.current);
    });
  }, [attemptId, storageKey]);

  const remaining = now === null ? null : deadlineMs - now;
  useEffect(() => {
    if (remaining !== null && remaining <= 0) submit();
  }, [remaining, submit]);

  // ---------- لوحة المفاتيح ----------
  const q = questions[current];
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMapOpen(false);
        if (!submitting) setConfirming(false);
        return;
      }
      if (confirming || mapOpen || e.target instanceof HTMLInputElement) return;
      const n = "1234١٢٣٤".indexOf(e.key) % 4;
      if ("1234١٢٣٤".includes(e.key) && q) choose(q.id, q.options[n].index);
      if (e.key === "ArrowLeft") setCurrent((c) => Math.min(c + 1, questions.length - 1));
      if (e.key === "ArrowRight") setCurrent((c) => Math.max(c - 1, 0));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const answeredCount = questions.filter((x) => answers[x.id] !== undefined).length;
  const unanswered = questions.length - answeredCount;
  const low = remaining !== null && remaining < 5 * 60_000;
  const critical = remaining !== null && remaining < 60_000;

  if (!q) return <p className="p-8 text-center">لا توجد أسئلة في هذا الاختبار.</p>;

  const isLast = current === questions.length - 1;
  const flaggedCount = questions.filter((x) => flags[x.id]).length;
  const go = (i: number) => {
    setCurrent(i);
    window.scrollTo({ top: 0 });
  };

  return (
    <div className="flex min-h-dvh flex-1 flex-col">
      {/* الشريط العلوي */}
      <header className="sticky top-0 z-20 bg-ink text-white">
        <div className="mx-auto flex h-15 max-w-2xl items-center justify-between gap-3 px-4">
          <div className="min-w-0">
            <div className="truncate text-sm font-medium">{title}</div>
            <div className="mt-0.5 flex items-center gap-1.5 text-xs text-white/55" aria-live="polite">
              <span
                className={cx(
                  "h-1.5 w-1.5 rounded-full",
                  saveState === "error" ? "bg-[#f19a92]" : saveState === "saving" ? "bg-gilt-soft" : "bg-[#7fd3a4]",
                )}
              />
              {saveState === "saving" ? "جارِ الحفظ..." : saveState === "error" ? "لم تُحفظ، تأكد من الاتصال بالإنترنت" : "إجاباتك محفوظة"}
            </div>
          </div>
          <div
            className={cx(
              "tabular flex h-10 items-center gap-1.5 rounded-md px-3 text-xl font-semibold transition-colors",
              critical ? "animate-pulse bg-wrong" : low ? "bg-gilt" : "bg-white/10",
            )}
            role="timer"
            aria-label="الوقت المتبقي"
          >
            <ClockIcon size={17} className="opacity-70" />
            <span dir="ltr">{remaining === null ? "--:--" : formatDuration(remaining)}</span>
          </div>
        </div>
        <div className="h-[3px] bg-white/10">
          <div
            className="h-full bg-gilt-soft transition-[width] duration-300"
            style={{ width: `${(answeredCount / questions.length) * 100}%` }}
          />
        </div>
      </header>

      <main className="mx-auto w-full max-w-2xl flex-1 px-4 pb-32 pt-5 sm:pt-8">
        {/* رأس السؤال */}
        <div className="mb-5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Octagram size={46} className="text-ink">
              {current + 1}
            </Octagram>
            <div className="text-sm leading-5">
              <div className="font-medium text-text">
                السؤال <span className="tabular">{current + 1}</span>
              </div>
              <div className="text-muted">
                من <span className="tabular">{questions.length}</span>، أجبت عن{" "}
                <span className="tabular">{answeredCount}</span>
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setFlags((f) => ({ ...f, [q.id]: !f[q.id] }))}
            className={cx(
              "flex h-10 items-center gap-1.5 rounded-md border px-3 text-xs font-medium transition-colors",
              flags[q.id] ? "border-gilt/40 bg-gilt-50 text-gilt" : "border-line bg-white text-muted hover:text-ink",
            )}
            aria-pressed={!!flags[q.id]}
          >
            <FlagIcon size={15} />
            {flags[q.id] ? "معلَّم" : "علّم للمراجعة"}
          </button>
        </div>

        {/* السؤال */}
        <h2 className="whitespace-pre-line font-naskh text-[1.45rem] leading-[2] text-text sm:text-[1.65rem] sm:leading-[2]">
          {q.text}
        </h2>

        <div className="mt-6 space-y-2.5" role="radiogroup" aria-label="الخيارات">
          {q.options.map((opt, i) => {
            const selected = answers[q.id] === opt.index;
            return (
              <button
                key={opt.index}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => choose(q.id, opt.index)}
                className={cx(
                  "flex min-h-15 w-full items-center gap-3.5 rounded-lg border bg-white px-3.5 py-3 text-start transition-[border-color,background-color,box-shadow]",
                  selected
                    ? "border-ink bg-ink-50 shadow-[inset_0_0_0_1px_var(--color-ink)]"
                    : "border-line hover:border-ink/30 active:bg-paper",
                )}
              >
                <span
                  className={cx(
                    "grid h-9 w-9 shrink-0 place-items-center rounded-md text-[0.95rem] font-semibold transition-colors",
                    selected ? "bg-ink text-white" : "bg-paper text-muted",
                  )}
                >
                  {LETTERS[i]}
                </span>
                <span className="font-naskh text-[1.2rem] leading-relaxed">{opt.text}</span>
              </button>
            );
          })}
        </div>

        <p className="mt-6 hidden text-center text-xs text-muted sm:block">
          اختصارات: الأرقام 1–4 للإجابة، والأسهم للتنقل بين الأسئلة
        </p>
      </main>

      {/* الشريط السفلي */}
      <nav className="pb-safe fixed inset-x-0 bottom-0 z-20 border-t border-line bg-white/95 backdrop-blur">
        <div className="mx-auto grid h-18 max-w-2xl grid-cols-[1fr_auto_1fr] items-center gap-2 px-4">
          <Button
            variant="secondary"
            size="lg"
            onClick={() => go(current - 1)}
            disabled={current === 0}
            className="justify-self-start px-4 disabled:opacity-40"
          >
            <ArrowPrevIcon size={18} />
            السابق
          </Button>
          <button
            type="button"
            onClick={() => setMapOpen(true)}
            className="flex h-13 flex-col items-center justify-center rounded-lg px-3 text-ink hover:bg-ink-50"
            aria-label="كل الأسئلة"
          >
            <GridIcon size={19} />
            <span className="tabular mt-0.5 text-xs text-muted">
              {answeredCount}/{questions.length}
            </span>
          </button>
          {isLast ? (
            <Button size="lg" variant="gilt" onClick={() => setConfirming(true)} className="justify-self-end px-4">
              إنهاء وتسليم
            </Button>
          ) : (
            <Button size="lg" onClick={() => go(current + 1)} className="justify-self-end px-4">
              التالي
              <ArrowNextIcon size={18} />
            </Button>
          )}
        </div>
      </nav>

      {/* خريطة الأسئلة */}
      {mapOpen && (
        <div className="fixed inset-0 z-30 flex items-end justify-center bg-ink/40 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label="كل الأسئلة" onClick={() => setMapOpen(false)}>
          <div className="pb-safe animate-sheet max-h-[85dvh] w-full max-w-2xl overflow-y-auto rounded-t-2xl bg-white sm:rounded-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="sticky top-0 flex items-center justify-between border-b border-line bg-white px-5 py-4">
              <div>
                <h3 className="font-semibold">كل الأسئلة</h3>
                <p className="mt-0.5 text-xs text-muted">
                  أجبت عن <span className="tabular">{answeredCount}</span> من <span className="tabular">{questions.length}</span>
                  {flaggedCount > 0 && (
                    <>
                      ، و<span className="tabular">{flaggedCount}</span> معلَّم للمراجعة
                    </>
                  )}
                </p>
              </div>
              <button type="button" onClick={() => setMapOpen(false)} className="-me-2 grid h-10 w-10 place-items-center rounded-md text-muted hover:bg-paper" aria-label="إغلاق">
                <XIcon size={20} />
              </button>
            </div>
            <div className="px-5 py-4">
              <div className="grid grid-cols-6 gap-2 sm:grid-cols-10">
                {questions.map((x, i) => (
                  <button
                    key={x.id}
                    type="button"
                    onClick={() => {
                      go(i);
                      setMapOpen(false);
                    }}
                    aria-current={i === current}
                    className={cx(
                      "tabular relative h-11 rounded-md text-sm font-medium transition-colors",
                      answers[x.id] !== undefined ? "bg-ink text-white" : "border border-line bg-white text-muted",
                      i === current && "ring-2 ring-gilt ring-offset-2",
                    )}
                  >
                    {i + 1}
                    {flags[x.id] && <span className="absolute left-1 top-1 h-2 w-2 rounded-full bg-gilt" />}
                  </button>
                ))}
              </div>
              <div className="mt-4 flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted">
                <span className="flex items-center gap-1.5">
                  <i className="inline-block h-3 w-3 rounded-sm bg-ink" /> مجاب
                </span>
                <span className="flex items-center gap-1.5">
                  <i className="inline-block h-3 w-3 rounded-sm border border-line bg-white" /> بدون إجابة
                </span>
                <span className="flex items-center gap-1.5">
                  <i className="inline-block h-2 w-2 rounded-full bg-gilt" /> معلَّم للمراجعة
                </span>
              </div>
            </div>
            <div className="border-t border-line px-5 py-4">
              <Button
                size="lg"
                variant="gilt"
                className="w-full"
                onClick={() => {
                  setMapOpen(false);
                  setConfirming(true);
                }}
              >
                إنهاء وتسليم الاختبار
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* تأكيد التسليم */}
      {confirming && (
        <div className="fixed inset-0 z-40 flex items-end justify-center bg-ink/40 sm:items-center sm:p-4" role="dialog" aria-modal="true">
          <div className="pb-safe animate-sheet w-full max-w-sm rounded-t-2xl bg-white px-6 pt-6 text-center sm:rounded-2xl sm:pb-0">
            <h3 className="font-naskh text-xl font-bold text-ink">تسليم الاختبار؟</h3>
            <p className="mt-2 text-sm leading-6 text-muted">
              {unanswered > 0 ? (
                <>
                  بقي <span className="tabular font-semibold text-wrong">{unanswered}</span> سؤال بدون إجابة.
                </>
              ) : (
                "أجبت عن جميع الأسئلة."
              )}{" "}
              لا يمكنك تغيير إجاباتك بعد التسليم.
            </p>
            <div className="mt-6 grid grid-cols-2 gap-2 pb-6">
              <Button variant="secondary" size="lg" onClick={() => setConfirming(false)} disabled={submitting}>
                رجوع
              </Button>
              <Button size="lg" onClick={submit} disabled={submitting}>
                {submitting ? "جارِ التسليم..." : "تسليم الآن"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
