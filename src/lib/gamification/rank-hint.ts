/**
 * 홈의 "○○(7점) 하나면 15위와 동점이에요" 문구. 바로 위 순위를 따라잡을 수 있는 가장 낮은 점수의 코스를 고른다.
 */
export function rankHint(
  point: number,
  others: number[],
  openRoutes: { name: string; point: number }[]
): { nextPoint: number | null; hint: string } {
  const above = others.filter((p) => p > point);
  if (above.length === 0) return { nextPoint: null, hint: "지금 1위예요. 자리를 지켜볼까요?" };
  const nextPoint = Math.min(...above);
  const rankAt = (p: number) => others.filter((o) => o > p).length + 1;
  const need = nextPoint - point;
  const pick = openRoutes.filter((r) => r.point >= need).sort((a, b) => a.point - b.point)[0];
  if (!pick) return { nextPoint, hint: `${need}점만 더 모으면 ${rankAt(nextPoint)}위와 동점이에요` };
  const result = rankAt(point + pick.point);
  const tied = others.includes(point + pick.point);
  return { nextPoint, hint: `${pick.name}(${pick.point}점) 하나면 ${tied ? `${result}위와 동점이에요` : `${result}위가 돼요`}` };
}
