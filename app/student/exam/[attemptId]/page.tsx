import { notFound, redirect } from "next/navigation";
import { requireStudent } from "@/lib/auth";
import { ExamError, loadOwnAttempt, toClientQuestions } from "@/lib/services/exams";
import { ExamRunner } from "./runner";

export default async function ExamPage({ params }: PageProps<"/student/exam/[attemptId]">) {
  const student = await requireStudent();
  const { attemptId } = await params;
  let data;
  try {
    data = await loadOwnAttempt(attemptId, student.id);
  } catch (e) {
    if (e instanceof ExamError) notFound();
    throw e;
  }
  const { attempt, exam, questions } = data;
  if (attempt.status === "submitted") redirect(`/student/result/${attempt.id}`);

  return (
    <ExamRunner
      attemptId={attempt.id}
      title={exam.title}
      questions={toClientQuestions(attempt, questions)}
      initialAnswers={attempt.answers}
      initialSeq={attempt.answersSeq}
      deadline={attempt.deadlineAt}
      serverNow={new Date().toISOString()}
    />
  );
}
