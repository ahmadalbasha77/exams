"use client";

import { Button } from "./ui";

export function PrintButton({ children = "طباعة" }: { children?: React.ReactNode }) {
  return (
    <Button type="button" variant="secondary" className="no-print" onClick={() => window.print()}>
      {children}
    </Button>
  );
}
