export type RankKey = "point" | "count";

/** 많은 순으로 정렬하고 동점은 같은 순위로 매긴다. (1, 2, 2, 4) */
export function rankBy<T extends Record<RankKey, number>>(rows: T[], key: RankKey): (T & { rank: number })[] {
  const other: RankKey = key === "point" ? "count" : "point";
  const sorted = [...rows].sort((a, b) => b[key] - a[key] || b[other] - a[other]);
  let rank = 1;
  return sorted.map((row, i) => {
    if (i > 0 && row[key] < sorted[i - 1][key]) rank = i + 1;
    return { ...row, rank };
  });
}
