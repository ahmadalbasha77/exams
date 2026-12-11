"use client";

import { useActionState } from "react";
import { openLoginCodeAction } from "@/app/actions/auth";
import { Button, Field, Input, Notice } from "@/components/ui";

export function LoginCodeForm() {
  const [state, action, pending] = useActionState(openLoginCodeAction, undefined);
  return (
    <form action={action} className="space-y-5">
      <Field label="رابط الدخول أو الرمز" hint="الرمز هو آخر جزء من الرابط، بعد /s/">
        <Input
          name="code"
          dir="ltr"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          placeholder="https://…/s/…"
          className="text-left"
          required
        />
      </Field>
      {state?.error && <Notice tone="wrong">{state.error}</Notice>}
      <Button type="submit" size="lg" className="w-full" disabled={pending}>
        {pending ? "جارِ الفتح..." : "متابعة"}
      </Button>
    </form>
  );
}
