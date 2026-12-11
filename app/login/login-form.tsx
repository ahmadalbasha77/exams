"use client";

import { useActionState } from "react";
import { studentLoginAction } from "@/app/actions/auth";
import { Button, Field, Input, Notice } from "@/components/ui";
import { NamePicker } from "@/components/name-picker";

/** نموذج الدخول لرابط جنس واحد: الأسماء المرسلة للمتصفح هي أسماء هذا الرابط فقط */
export function LoginForm({ code, names }: { code: string; names: { id: string; name: string }[] }) {
  const [state, action, pending] = useActionState(studentLoginAction, undefined);

  return (
    <form action={action} className="space-y-5">
      <input type="hidden" name="code" value={code} />
      <NamePicker name="studentId" options={names} />
      <Field label="كلمة السر">
        <Input name="password" type="password" autoComplete="current-password" required />
      </Field>
      {state?.error && <Notice tone="wrong">{state.error}</Notice>}
      <Button type="submit" size="lg" className="w-full" disabled={pending}>
        {pending ? "جارِ الدخول..." : "دخول"}
      </Button>
    </form>
  );
}
