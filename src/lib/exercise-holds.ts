/**
 * 왕복(round trip)을 포함한 실제 진행 홀드/클립 수 계산.
 * 왕복 N회 = 진행한 홀드(클립)수만큼을 N번 반복한 것으로 간주해 곱한다.
 * 왕복이 없으면(0회) 진행 홀드수를 그대로 사용한다.
 * 코스 전체 개수를 넘겨 적은 기록은 왕복한 만큼이 이미 들어 있으므로 곱하지 않는다.
 */
export function effectiveProgressCount(
  progressCount: number,
  roundTripCount: number,
  total: number
): number {
  return roundTripCount > 0 && progressCount <= total ? progressCount * roundTripCount : progressCount;
}

/** 진행 개수로 계산한 왕복 횟수. 끝까지 갔다가 돌아와야 1회이므로 100개 코스면 200부터 1회, 400부터 2회. */
export const roundTripsOf = (progress: number, total: number) => (total > 0 ? Math.floor(progress / (total * 2)) : 0);
