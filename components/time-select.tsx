"use client";

import { useState } from "react";

const sel =
  "h-12 rounded-lg border border-line bg-white px-2 text-base text-text focus:border-ink focus:outline-none focus:ring-2 focus:ring-ink/15 sm:h-10 sm:text-sm";

/**
 * اختيار الوقت بنظام 12 ساعة (ساعة، دقيقة، ص/م).
 * القيمة المرسلة مع النموذج بصيغة 24 ساعة "HH:MM" في حقل مخفي بنفس الاسم.
 */
export function TimeSelect({ name, defaultValue, label }: { name: string; defaultValue: string; label: string }) {
  const [h0, m0] = defaultValue.split(":").map(Number);
  const [hour, setHour] = useState(((h0 + 11) % 12) + 1); // 1..12
  const [minute, setMinute] = useState(m0);
  const [pm, setPm] = useState(h0 >= 12);

  const h24 = (hour % 12) + (pm ? 12 : 0);
  const value = `${String(h24).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
  const minutes = [...new Set([...Array.from({ length: 12 }, (_, i) => i * 5), m0])].sort((a, b) => a - b);

  return (
    <div className="flex gap-1.5" dir="ltr" role="group" aria-label={label}>
      <input type="hidden" name={name} value={value} />
      <select aria-label="الساعة" className={`${sel} min-w-0 flex-1`} value={hour} onChange={(e) => setHour(Number(e.target.value))}>
        {Array.from({ length: 12 }, (_, i) => i + 1).map((h) => (
          <option key={h} value={h}>
            {h}
          </option>
        ))}
      </select>
      <select aria-label="الدقيقة" className={`${sel} min-w-0 flex-1`} value={minute} onChange={(e) => setMinute(Number(e.target.value))}>
        {minutes.map((m) => (
          <option key={m} value={m}>
            {String(m).padStart(2, "0")}
          </option>
        ))}
      </select>
      <select aria-label="صباحاً أو مساءً" className={`${sel} min-w-0 flex-1`} value={pm ? "pm" : "am"} onChange={(e) => setPm(e.target.value === "pm")}>
        <option value="am">ص</option>
        <option value="pm">م</option>
      </select>
    </div>
  );
}
