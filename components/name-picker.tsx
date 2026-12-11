"use client";

import { useId, useMemo, useRef, useState } from "react";
import { cx } from "./ui";

/** توحيد الكتابة العربية للبحث: أ/إ/آ=ا، ة=ه، ى=ي، بدون تشكيل أو مسافات زايدة */
function norm(s: string) {
  return s
    .replace(/[ً-ْـ]/g, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

/**
 * اختيار الاسم من قائمة مع بحث: الطالب بيكتب جزء من اسمه وبتظهر الأسماء المطابقة.
 * القيمة المرسلة: id الطالب بحقل مخفي اسمه name.
 */
export function NamePicker({
  name,
  options,
  label = "الاسم",
  placeholder = "اكتب اسمك أو اختره",
}: {
  name: string;
  options: { id: string; name: string }[];
  label?: string;
  placeholder?: string;
}) {
  const id = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<{ id: string; name: string } | null>(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);

  const sorted = useMemo(() => [...options].sort((a, b) => a.name.localeCompare(b.name, "ar")), [options]);
  const matches = useMemo(() => {
    const q = norm(query);
    if (!q || (selected && query === selected.name)) return sorted;
    const words = q.split(" ");
    return sorted.filter((o) => {
      const n = norm(o.name);
      return words.every((w) => n.includes(w));
    });
  }, [query, sorted, selected]);

  const choose = (o: { id: string; name: string }) => {
    setSelected(o);
    setQuery(o.name);
    setOpen(false);
  };

  return (
    <div className="relative space-y-1.5">
      <label htmlFor={id} className="block text-sm font-medium text-text">
        {label}
      </label>
      <input type="hidden" name={name} value={selected?.id ?? ""} />
      <div className="relative">
        <input
          ref={inputRef}
          id={id}
          type="text"
          role="combobox"
          aria-expanded={open}
          aria-controls={`${id}-list`}
          aria-autocomplete="list"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          placeholder={placeholder}
          value={query}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 120)}
          onChange={(e) => {
            setQuery(e.target.value);
            setSelected(null);
            setActive(0);
            setOpen(true);
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setOpen(true);
              setActive((a) => Math.min(a + 1, matches.length - 1));
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setActive((a) => Math.max(a - 1, 0));
            } else if (e.key === "Enter" && open && matches[active]) {
              e.preventDefault();
              choose(matches[active]);
            } else if (e.key === "Escape") {
              setOpen(false);
            }
          }}
          className={cx(
            "h-12 w-full rounded-lg border bg-white pe-10 ps-3 text-base text-text placeholder:text-muted/70 focus:outline-none focus:ring-2 focus:ring-ink/15 sm:h-11",
            selected ? "border-ink/40" : "border-line focus:border-ink",
          )}
        />
        <span
          aria-hidden
          className={cx(
            "pointer-events-none absolute inset-y-0 end-3 grid place-items-center text-lg",
            selected ? "text-good" : "text-muted",
          )}
        >
          {selected ? "✓" : "⌄"}
        </span>
      </div>

      {open && (
        <ul
          id={`${id}-list`}
          role="listbox"
          className="absolute inset-x-0 top-full z-30 mt-1 max-h-64 overflow-y-auto overscroll-contain rounded-lg border border-line bg-white py-1 shadow-[0_12px_32px_-12px_rgba(19,57,47,0.35)]"
        >
          {matches.length === 0 ? (
            <li className="px-4 py-3 text-sm text-muted">لا يوجد اسم بهذه الحروف. جرّب جزءاً آخر من اسمك.</li>
          ) : (
            matches.map((o, i) => (
              <li key={o.id} role="option" aria-selected={selected?.id === o.id}>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => choose(o)}
                  onMouseEnter={() => setActive(i)}
                  className={cx(
                    "block w-full px-4 py-2.5 text-start text-base",
                    i === active ? "bg-ink-50" : "",
                    selected?.id === o.id ? "font-semibold text-ink" : "text-text",
                  )}
                >
                  {o.name}
                </button>
              </li>
            ))
          )}
        </ul>
      )}
    </div>
  );
}
