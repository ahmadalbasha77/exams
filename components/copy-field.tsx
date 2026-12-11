"use client";

import { useState } from "react";
import { Button } from "./ui";

export function CopyField({ value }: { value: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="flex gap-2">
      <input
        readOnly
        value={value}
        dir="ltr"
        onFocus={(e) => e.target.select()}
        className="h-11 min-w-0 flex-1 rounded-lg border border-line bg-paper px-3 text-sm text-text sm:h-10"
      />
      <Button
        type="button"
        variant="secondary"
        onClick={async () => {
          await navigator.clipboard?.writeText(value);
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        }}
      >
        {copied ? "تم النسخ" : "نسخ"}
      </Button>
    </div>
  );
}
