"use client";

import { useActionState, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { Button, Notice } from "./ui";

type State = { error?: string; ok?: string; passwords?: { name: string; password: string }[] } | undefined;

export function ActionForm({
  action,
  children,
  className,
}: {
  action: (state: State, form: FormData) => Promise<State>;
  children: ReactNode;
  className?: string;
}) {
  const [state, formAction] = useActionState(action, undefined);
  return (
    <form action={formAction} className={className}>
      {children}
      {state?.error && (
        <div className="mt-3">
          <Notice tone="wrong">{state.error}</Notice>
        </div>
      )}
      {state?.ok && (
        <div className="mt-3">
          <Notice tone="right">{state.ok}</Notice>
        </div>
      )}
      {state?.passwords && state.passwords.length > 0 && <PasswordList items={state.passwords} />}
    </form>
  );
}

function PasswordList({ items }: { items: { name: string; password: string }[] }) {
  return (
    <div className="mt-3 rounded-lg border border-gilt/40 bg-gilt-50 p-4">
      <div className="mb-2 flex items-center justify-between gap-2">
        <p className="text-sm font-medium text-gilt">
          تظهر كلمات السر مرة واحدة فقط. انسخها أو اطبعها الآن.
        </p>
        <button
          type="button"
          className="no-print rounded-md bg-white px-2 py-1 text-xs text-ink hover:bg-ink-50"
          onClick={() =>
            navigator.clipboard?.writeText(items.map((i) => `${i.name}\t${i.password}`).join("\n"))
          }
        >
          نسخ الكل
        </button>
      </div>
      <table className="w-full text-sm">
        <tbody>
          {items.map((i) => (
            <tr key={i.name} className="border-t border-gilt/20">
              <td className="py-1.5">{i.name}</td>
              <td className="tabular py-1.5 text-left font-semibold" dir="ltr">
                {i.password}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function SubmitButton({
  children,
  pendingText = "جارِ الحفظ...",
  ...props
}: React.ComponentProps<typeof Button> & { pendingText?: string }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" disabled={pending || props.disabled} {...props}>
      {pending ? pendingText : children}
    </Button>
  );
}

/** زر يطلب تأكيداً قبل الإرسال (للحذف) */
export function ConfirmButton({
  message,
  children,
  ...props
}: React.ComponentProps<typeof Button> & { message: string }) {
  const { pending } = useFormStatus();
  return (
    <Button
      type="submit"
      disabled={pending}
      onClick={(e) => {
        if (!confirm(message)) e.preventDefault();
      }}
      {...props}
    >
      {children}
    </Button>
  );
}
