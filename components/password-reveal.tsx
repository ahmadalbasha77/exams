"use client";

import { useState, useTransition } from "react";
import { revealStudentPasswordAction } from "@/app/actions/teacher";
import { cx } from "./ui";

/** زر بيظهر كلمة سر الطالب للمعلم. ما بتنبعت للمتصفح إلا لما ينضغط. */
export function PasswordReveal({ studentId, className }: { studentId: string; className?: string }) {
  const [password, setPassword] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [shown, setShown] = useState(false);
  const [copied, setCopied] = useState(false);
  const [pending, start] = useTransition();

  const toggle = () => {
    if (shown) return setShown(false);
    if (password) return setShown(true);
    setError(null);
    start(async () => {
      const r = await revealStudentPasswordAction(studentId);
      if (r.password) {
        setPassword(r.password);
        setShown(true);
      } else setError(r.error ?? "تعذر عرض كلمة السر");
    });
  };

  const copy = async () => {
    if (!password) return;
    await navigator.clipboard?.writeText(password);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className={cx("flex shrink-0 items-center gap-1.5", className)}>
      {shown && password && (
        <button
          type="button"
          onClick={copy}
          title="نسخ كلمة السر"
          className="tabular rounded-md bg-gilt/10 px-2.5 py-1 font-mono text-sm font-semibold tracking-wider text-ink hover:bg-gilt/20"
          dir="ltr"
        >
          {copied ? "✓" : password}
        </button>
      )}
      {error && !shown && (
        <span role="alert" className="max-w-[14rem] text-xs leading-5 text-wrong">
          {error}
        </span>
      )}
      <button
        type="button"
        onClick={toggle}
        disabled={pending}
        aria-pressed={shown}
        aria-label={shown ? "إخفاء كلمة السر" : "إظهار كلمة السر"}
        title={shown ? "إخفاء كلمة السر" : "إظهار كلمة السر"}
        className="grid h-9 w-9 place-items-center rounded-md text-muted hover:bg-ink-50 hover:text-ink disabled:opacity-50"
      >
        {pending ? (
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
        ) : shown ? (
          <EyeOff />
        ) : (
          <Eye />
        )}
      </button>
    </div>
  );
}

function Eye() {
  return (
    <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

function EyeOff() {
  return (
    <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M3 3l18 18" />
      <path d="M10.6 6.1A10.5 10.5 0 0 1 12 6c6.5 0 10 6 10 6a17 17 0 0 1-3.2 3.9M6.6 6.6C3.8 8.4 2 12 2 12s3.5 7 10 7a9.7 9.7 0 0 0 4.4-1" />
      <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" />
    </svg>
  );
}
