/** تجميع الدروس حسب الوحدة مع الحفاظ على الترتيب */
export function groupByUnit<T extends { unit: string | null }>(items: T[], fallback = "بدون وحدة") {
  const groups: { unit: string; items: T[] }[] = [];
  for (const it of items) {
    const unit = it.unit ?? fallback;
    const g = groups.find((x) => x.unit === unit);
    if (g) g.items.push(it);
    else groups.push({ unit, items: [it] });
  }
  return groups;
}
