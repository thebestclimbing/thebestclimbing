/** 시즌 점수 규칙. DB를 모르는 순수 함수만 둔다. 코스 점수 계산식은 DB(048_formula_weight_on_holds.sql)의 formula_point와 같아야 한다. */

export const FORMULA_GRADES = ["5.9", "10", "11", "12", "13"] as const;
export const FORMULA_DETAILS = ["a", "b", "c", "d"] as const;

/** base: 난이도 앞자리의 기본점수, weight: 뒷자리의 가중치(홀드 수의 %) */
export type PointFormula = { base: Record<string, number>; weight: Record<string, number> };

/** 홀드 수 + 기본점수 + 홀드 수 × 가중치% */
export function formulaPoint(f: PointFormula, gradeValue: string, gradeDetail: string, holds: number): number {
  return Math.round((f.base[gradeValue] ?? 0) + (holds * (100 + (f.weight[gradeDetail] ?? 0))) / 100);
}

/** 승인된 완등 하나로 받는 점수. 쌓는 시즌은 왕복 횟수 + 1을 곱한다. */
export const climbPoint = (routePoint: number, roundTrips: number, stacked: boolean) => (stacked ? routePoint * (roundTrips + 1) : routePoint);

export type ApprovedClimb = { routeId: string; roundTrips: number };

/** 코스별로 받은 점수. 쌓는 시즌은 승인된 완등을 모두 더하고, 아니면 코스당 한 번만 준다. 시즌에 없는 코스는 0점 */
export function scoreByRoute(climbs: ApprovedClimb[], points: { get(routeId: string): number | undefined }, stacked: boolean): Map<string, number> {
  const scores = new Map<string, number>();
  for (const c of climbs) {
    const point = climbPoint(points.get(c.routeId) ?? 0, c.roundTrips, stacked);
    scores.set(c.routeId, stacked ? (scores.get(c.routeId) ?? 0) + point : point);
  }
  return scores;
}

export const totalScore = (scores: Map<string, number>) => [...scores.values()].reduce((sum, p) => sum + p, 0);
