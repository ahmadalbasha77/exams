// التعامل مع الوقت بتوقيت الأردن (UTC+3 ثابت بدون توقيت صيفي منذ 2022)
// يمكن تغييره من APP_TZ و APP_TZ_OFFSET

export const TZ = process.env.APP_TZ || "Asia/Amman";
export const TZ_OFFSET = process.env.APP_TZ_OFFSET || "+03:00";

/** تاريخ ووقت محلي من نموذج الإدخال => ISO (UTC) */
export function localToIso(date: string, time: string): string {
  return new Date(`${date}T${time}:00${TZ_OFFSET}`).toISOString();
}

/** ISO => تاريخ ووقت محلي لعرضه في حقول الإدخال */
export function isoToLocal(iso: string): { date: string; time: string } {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(iso));
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return { date: `${get("year")}-${get("month")}-${get("day")}`, time: `${get("hour")}:${get("minute")}` };
}

/** الوقت الحالي (دالة منفصلة حتى يكون واضح إنه وقت الطلب) */
export const nowMs = () => Date.now();

export function todayLocal(): string {
  return isoToLocal(new Date().toISOString()).date;
}

export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T12:00:00${TZ_OFFSET}`);
  d.setUTCDate(d.getUTCDate() + days);
  return isoToLocal(d.toISOString()).date;
}

// تقويم ميلادي بأسماء الأشهر (يناير، فبراير...)، أرقام لاتينية، ونظام 12 ساعة (ص/م)
const fmt = (opts: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("ar-EG-u-nu-latn-ca-gregory", {
    timeZone: TZ,
    ...(opts.hour ? { hour12: true } : {}),
    ...opts,
  });

export const formatDate = (iso: string) =>
  fmt({ weekday: "long", day: "numeric", month: "long" }).format(new Date(iso));
export const formatShortDate = (iso: string) => fmt({ day: "numeric", month: "numeric" }).format(new Date(iso));
export const formatTime = (iso: string) => fmt({ hour: "numeric", minute: "2-digit" }).format(new Date(iso));
export const formatDateTime = (iso: string) =>
  fmt({ day: "numeric", month: "long", hour: "numeric", minute: "2-digit" }).format(new Date(iso));

export function formatDuration(ms: number): string {
  const total = Math.max(0, Math.round(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

export const formatWeekday = (iso: string) => fmt({ weekday: "long" }).format(new Date(iso));
export const formatDayMonth = (iso: string) => fmt({ day: "numeric", month: "long" }).format(new Date(iso));
export const formatDayNumber = (iso: string) => fmt({ day: "numeric" }).format(new Date(iso));
