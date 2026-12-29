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

/**
 * 입력 화면에서 진행 개수를 바꿨을 때의 왕복 횟수.
 * 왕복 1회는 코스를 끝까지 갔다가 한 번 더 간 것(전체 개수의 두 배)이다. 100개 코스면 200부터 1회, 400부터 2회.
 * 전체 개수를 넘기면 자동으로 계산하고, 다시 전체 개수 이하로 내리면 0, 그 밖에는 적어 둔 값을 지킨다.
 */
export function nextRoundTrips(current: number, prevProgress: number, progress: number, total: number): number {
  if (total <= 0) return current;
  if (progress > total) return Math.floor(progress / (total * 2));
  return prevProgress > total ? 0 : current;
}
