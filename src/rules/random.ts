// Picking things at random.
export const pick = <T>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)]!;

export function shuffle<T>(list: readonly T[]): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

export function weightedPick<T>(items: readonly T[], weightOf: (item: T) => number): T {
  const weights = items.map(weightOf);
  let r = Math.random() * weights.reduce((s, w) => s + w, 0);
  const i = weights.findIndex((w) => (r -= w) <= 0);
  return items.at(i)!;
}
