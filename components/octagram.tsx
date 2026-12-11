// النجمة الثمانية (شكل علامة الحزب في المصحف) – العنصر الزخرفي الوحيد في الهوية

export function Octagram({
  size = 40,
  className,
  children,
  filled = false,
}: {
  size?: number;
  className?: string;
  children?: React.ReactNode;
  filled?: boolean;
}) {
  return (
    <span className={`relative inline-grid place-items-center shrink-0 ${className ?? ""}`} style={{ width: size, height: size }}>
      <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full" aria-hidden>
        <rect x="18" y="18" width="64" height="64" fill={filled ? "currentColor" : "none"} stroke="currentColor" strokeWidth="5" />
        <rect
          x="18"
          y="18"
          width="64"
          height="64"
          transform="rotate(45 50 50)"
          fill={filled ? "currentColor" : "none"}
          stroke="currentColor"
          strokeWidth="5"
        />
      </svg>
      {children !== undefined && (
        <span className={`relative text-[0.8em] font-semibold tabular ${filled ? "text-white" : ""}`}>{children}</span>
      )}
    </span>
  );
}
