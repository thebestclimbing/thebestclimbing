/** 회원권 만료 알림 문구. DB를 모르는 순수 함수만 둔다. */

/** 마지막 이용일까지 남은 날 */
export const REMIND_DAYS = [7, 1] as const;

/** YYYY-MM-DD에 날짜를 더한다. */
export const addDays = (isoDate: string, days: number): string => new Date(Date.parse(`${isoDate}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);

export function membershipMessage(daysLeft: (typeof REMIND_DAYS)[number], end: string) {
  const [, m, d] = end.split("-").map(Number);
  return {
    title: daysLeft === 1 ? "회원권이 내일 끝나요" : "회원권이 일주일 뒤 끝나요",
    body: `${m}월 ${d}일까지 이용할 수 있어요. 계속 이용하려면 센터에 말씀해 주세요.`,
    url: "/member",
    tag: "membership",
  };
}
