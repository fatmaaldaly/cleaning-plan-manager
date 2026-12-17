/** Groups items (already sorted newest first) into consecutive sections by local calendar day. */
export function groupByDay<T>(items: readonly T[], dateOf: (item: T) => string, label: (iso: string) => string) {
  const sections: { title: string; data: T[] }[] = [];
  for (const item of items) {
    const title = label(dateOf(item));
    const last = sections.at(-1);
    if (last?.title === title) last.data.push(item);
    else sections.push({ title, data: [item] });
  }
  return sections;
}
