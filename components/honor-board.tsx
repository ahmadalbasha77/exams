import Link from "next/link";
import type { HonorBoard, HonorEntry } from "@/lib/services/stats";
import { cx } from "./ui";

/**
 * لوحة الشرف: أعلى معدل عام، وأعلى علامة بآخر اختبار.
 * hrefFor: رابط لكل طالب (للمعلم بس). meId: يميّز صف الطالب نفسه.
 */
export function HonorBoardView({
  board,
  hrefFor,
  meId,
  showGender = false,
}: {
  board: HonorBoard;
  hrefFor?: (id: string) => string;
  meId?: string;
  showGender?: boolean;
}) {
  if (board.topAverage.length === 0 && !board.lastExam?.top.length) {
    return (
      <p className="rounded-xl border border-dashed border-line px-5 py-6 text-center text-sm leading-6 text-muted">
        لوحة الشرف بتظهر هون بعد ما يسكّر أول اختبار.
      </p>
    );
  }
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Board
        title="أعلى معدل عام"
        note="من كل الاختبارات"
        entries={board.topAverage}
        hrefFor={hrefFor}
        meId={meId}
        showGender={showGender}
        mine={board.me && board.me.averageRank !== null ? { rank: board.me.averageRank, of: board.me.of } : undefined}
      />
      {board.lastExam && board.lastExam.top.length > 0 && (
        <Board
          title="أعلى علامة"
          note={board.lastExam.title}
          entries={board.lastExam.top}
          hrefFor={hrefFor}
          meId={meId}
          showGender={showGender}
          mine={
            board.me && board.me.lastExamRank !== null ? { rank: board.me.lastExamRank, of: board.me.lastOf } : undefined
          }
        />
      )}
    </div>
  );
}

function Board({
  title,
  note,
  entries,
  hrefFor,
  meId,
  showGender,
  mine,
}: {
  title: string;
  note: string;
  entries: HonorEntry[];
  hrefFor?: (id: string) => string;
  meId?: string;
  showGender: boolean;
  mine?: { rank: number; of: number };
}) {
  const [first, ...rest] = entries;
  if (!first) return null;
  const meInTop = entries.some((e) => e.studentId === meId);
  return (
    <section className="overflow-hidden rounded-xl border border-line bg-white">
      <header className="flex items-baseline justify-between gap-3 px-4 pt-4">
        <h3 className="text-sm font-semibold text-ink">{title}</h3>
        <span className="truncate text-xs text-muted">{note}</span>
      </header>

      {/* الأول: بارز */}
      <Row entry={first} href={hrefFor?.(first.studentId)} me={first.studentId === meId} showGender={showGender} lead />

      {rest.length > 0 && (
        <ol className="divide-y divide-line border-t border-line">
          {rest.map((e) => (
            <li key={e.studentId}>
              <Row entry={e} href={hrefFor?.(e.studentId)} me={e.studentId === meId} showGender={showGender} />
            </li>
          ))}
        </ol>
      )}

      {mine && !meInTop && (
        <div className="flex items-center justify-between border-t border-line bg-paper/70 px-4 py-2.5 text-sm">
          <span className="text-muted">ترتيبك</span>
          <span className="tabular font-semibold text-ink">
            {mine.rank} <span className="font-normal text-muted">من {mine.of}</span>
          </span>
        </div>
      )}
    </section>
  );
}

function Row({
  entry: e,
  href,
  me,
  showGender,
  lead = false,
}: {
  entry: HonorEntry;
  href?: string;
  me: boolean;
  showGender: boolean;
  lead?: boolean;
}) {
  const body = (
    <div className={cx("flex items-center gap-3 px-4", lead ? "py-4" : "py-3", me && "bg-gilt/[0.07]")}>
      <Medal rank={e.rank} big={lead} />
      <div className="min-w-0 flex-1">
        <div className={cx("truncate", lead ? "font-naskh text-[1.25rem] font-bold leading-snug text-ink" : "text-[0.95rem] font-medium")}>
          {e.name}
          {me && <span className="ms-1.5 align-middle font-sans text-xs font-medium text-gilt">(أنت)</span>}
        </div>
        <div className="text-xs text-muted">
          {showGender && <>{e.gender === "female" ? "طالبة" : "طالب"}، </>}
          <span className="tabular">{e.detail}</span>
        </div>
      </div>
      <span className={cx("tabular shrink-0 font-semibold text-ink", lead ? "text-2xl" : "text-base")} dir="ltr">
        {e.value}%
      </span>
    </div>
  );
  return href ? (
    <Link href={href} className="block transition-colors hover:bg-ink-50/50">
      {body}
    </Link>
  ) : (
    body
  );
}

/** المركز: الأول ذهبي، الثاني فضي، الثالث نحاسي */
function Medal({ rank, big }: { rank: number; big?: boolean }) {
  const tone =
    rank === 1
      ? "bg-gilt text-white"
      : rank === 2
        ? "bg-[#8a9690] text-white"
        : rank === 3
          ? "bg-[#a86b45] text-white"
          : "bg-paper text-muted";
  return (
    <span
      className={cx(
        "tabular grid shrink-0 place-items-center rounded-full font-semibold",
        big ? "h-10 w-10 text-base" : "h-7 w-7 text-xs",
        tone,
      )}
    >
      {rank}
    </span>
  );
}
