export const DEPOSIT = 10_000;
export const MAX_GUESTS = 20;
export const ACCOUNT = { bank: "카카오뱅크", number: "3333-07-2364579", holder: "정호영" };

export const HOURS = [["평일", "11:00~22:00"], ["토요일", "11:00~18:00"], ["일요일, 공휴일", "휴무"]] as const;

const hours = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => `${from + i}:00`);

/** 그날 예약할 수 있는 시간. 문 닫기 한 시간 전까지. 일요일은 휴무라 빈 배열 */
export function reservationTimes(date: string): string[] {
  const day = new Date(`${date}T00:00:00Z`).getUTCDay();
  if (Number.isNaN(day) || day === 0) return [];
  return hours(11, day === 6 ? 17 : 21);
}

/** 한국 시간 기준 예약 시각. 형식이 틀리거나 고를 수 없는 시간이면 null */
export function reservationAt(date: string, time: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !reservationTimes(date).includes(time)) return null;
  const at = new Date(`${date}T${time}:00+09:00`);
  return Number.isNaN(at.getTime()) ? null : at;
}

/** 숫자만 남긴 전화번호. 전화번호로 볼 수 없으면 null */
export function phoneDigits(input: string): string | null {
  const digits = input.replace(/\D/g, "");
  return /^0\d{8,10}$/.test(digits) ? digits : null;
}

export const won = (n: number) => `${n.toLocaleString("ko-KR")}원`;
