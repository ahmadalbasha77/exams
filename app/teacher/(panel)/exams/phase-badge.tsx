import { Badge } from "@/components/ui";
import type { ExamPhase } from "@/lib/services/exams";

const labels: Record<ExamPhase, [string, "muted" | "gilt" | "right" | "ink"]> = {
  draft: ["مسودة", "muted"],
  upcoming: ["قادم", "gilt"],
  open: ["مفتوح الآن", "right"],
  closed: ["منتهي", "ink"],
};

export function PhaseBadge({ phase }: { phase: ExamPhase }) {
  const [label, tone] = labels[phase];
  return <Badge tone={tone}>{label}</Badge>;
}
