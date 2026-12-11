"use server";

import { redirect } from "next/navigation";
import { requireStudent } from "@/lib/auth";
import { ExamError, saveAnswers, startAttempt, submitAttempt } from "@/lib/services/exams";

export async function startExamAction(form: FormData) {
  const student = await requireStudent();
  const examId = String(form.get("examId") ?? "");
  let attemptId: string;
  try {
    attemptId = (await startAttempt(student.id, examId)).id;
  } catch (e) {
    const msg = e instanceof ExamError ? e.message : "تعذر بدء الاختبار";
    redirect(`/student?error=${encodeURIComponent(msg)}`);
  }
  redirect(`/student/exam/${attemptId}`);
}

function sanitize(answers: unknown): Record<string, number> {
  if (!answers || typeof answers !== "object") return {};
  return Object.fromEntries(
    Object.entries(answers as Record<string, unknown>).filter(([, v]) => typeof v === "number"),
  ) as Record<string, number>;
}

export async function saveAnswersAction(attemptId: string, answers: Record<string, number>, seq: number) {
  const student = await requireStudent();
  try {
    return await saveAnswers(attemptId, student.id, sanitize(answers), Number(seq) || 0);
  } catch {
    return { ok: false };
  }
}

export async function submitExamAction(attemptId: string, answers: Record<string, number>, seq: number) {
  const student = await requireStudent();
  await submitAttempt(attemptId, student.id, sanitize(answers), Number(seq) || 0);
  redirect(`/student/result/${attemptId}`);
}
