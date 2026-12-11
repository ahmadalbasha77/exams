// رسم خطي لتطور علامة الطالب مع خط مرجعي لمتوسط الصف.
// سلسلة واحدة (الطالب) + خط مرجعي رمادي متقطع، كل نقطة لها تلميح عند المرور.

export interface ProgressPoint {
  label: string;
  title: string;
  value: number | null; // نسبة الطالب (null = غائب)
  average: number | null; // متوسط الصف
}

export function ProgressChart({ points }: { points: ProgressPoint[] }) {
  const W = 720;
  const H = 200;
  const pad = { top: 16, right: 16, bottom: 30, left: 36 };
  const iw = W - pad.left - pad.right;
  const ih = H - pad.top - pad.bottom;
  const n = points.length;
  // RTL: أقدم اختبار على اليمين
  const x = (i: number) => pad.left + (n === 1 ? iw / 2 : iw - (i * iw) / (n - 1));
  const y = (v: number) => pad.top + ih - (v / 100) * ih;

  const line = (key: "value" | "average") => {
    let d = "";
    let pen = false;
    points.forEach((p, i) => {
      const v = p[key];
      if (v === null) {
        pen = false;
        return;
      }
      d += `${pen ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`;
      pen = true;
    });
    return d;
  };

  return (
    <figure>
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full max-h-[260px]" role="img" aria-label="تطور العلامات عبر الاختبارات">
        {[0, 50, 100].map((t) => (
          <g key={t}>
            <line x1={pad.left} x2={W - pad.right} y1={y(t)} y2={y(t)} stroke="var(--color-line)" strokeWidth="1" />
            <text x={pad.left - 8} y={y(t) + 4} textAnchor="end" fontSize="11" fill="var(--color-muted)">
              {t}%
            </text>
          </g>
        ))}
        <path d={line("average")} fill="none" stroke="#9aa5a0" strokeWidth="1.5" strokeDasharray="4 4" />
        <path d={line("value")} fill="none" stroke="var(--color-ink)" strokeWidth="2" strokeLinejoin="round" />
        {points.map((p, i) => (
          <g key={i}>
            {/* منطقة تفاعل أكبر من النقطة */}
            <rect x={x(i) - 14} y={pad.top} width={28} height={ih} fill="transparent">
              <title>
                {`${p.title}\n${p.value === null ? "غائب" : `العلامة: ${p.value}%`}${p.average !== null ? `\nمتوسط الصف: ${p.average}%` : ""}`}
              </title>
            </rect>
            {p.value === null ? (
              <text x={x(i)} y={y(0) - 4} textAnchor="middle" fontSize="10" fill="var(--color-wrong)" pointerEvents="none">
                غائب
              </text>
            ) : (
              <circle cx={x(i)} cy={y(p.value)} r="4.5" fill="var(--color-ink)" stroke="white" strokeWidth="2" pointerEvents="none" />
            )}
            <text x={x(i)} y={H - 10} textAnchor="middle" fontSize="11" fill="var(--color-muted)">
              {p.label}
            </text>
          </g>
        ))}
      </svg>
      <figcaption className="mt-2 flex items-center gap-4 text-xs text-muted">
        <span className="flex items-center gap-1.5">
          <i className="inline-block h-0.5 w-5 bg-ink" /> علامة الطالب
        </span>
        <span className="flex items-center gap-1.5">
          <i className="inline-block w-5 border-t-2 border-dashed border-[#9aa5a0]" /> متوسط الصف
        </span>
      </figcaption>
    </figure>
  );
}
