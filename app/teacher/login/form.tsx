"use client";

import { useActionState } from "react";
import { teacherLoginAction } from "@/app/actions/auth";
import { Button, Field, Input, Notice } from "@/components/ui";

export function TeacherLoginForm() {
  const [state, action, pending] = useActionState(teacherLoginAction, undefined);
  return (
    <form action={action} className="space-y-5">
      <Field label="البريد الإلكتروني">
        <Input name="email" type="email" dir="ltr" autoComplete="username" inputMode="email" required autoFocus />
      </Field>
      <Field label="كلمة السر">
        <Input name="password" type="password" dir="ltr" autoComplete="current-password" required />
      </Field>
      {state?.error && <Notice tone="wrong">{state.error}</Notice>}
      <Button type="submit" size="lg" className="w-full" disabled={pending}>
        {pending ? "جارِ الدخول..." : "دخول"}
      </Button>
    </form>
  );
}
