/**
 * 한국 시간(Asia/Seoul) 기준 날짜/시간 유틸
 */

const TZ = "Asia/Seoul";

/** ISO 날짜 문자열(YYYY-MM-DD)을 한국 시간 기준 오늘과 비교해 오늘인지 */
export function isTodayKST(isoDate: string): boolean {
  const today = getTodayISOKST();
  return isoDate === today;
}

/** 한국 시간 기준 오늘 날짜 YYYY-MM-DD */
export function getTodayISOKST(): string {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const parts = formatter.formatToParts(new Date());
  const y = parts.find((p) => p.type === "year")!.value;
  const m = parts.find((p) => p.type === "month")!.value;
  const d = parts.find((p) => p.type === "day")!.value;
  return `${y}-${m}-${d}`;
}

/** 한국 시간 기준 이번 주 월요일~오늘 { start, end } (YYYY-MM-DD) */
export function getWeekStartEndKST(): { start: string; end: string } {
  const today = getTodayISOKST();
  const dayOfWeek = new Date(`${today}T12:00:00`).getDay();
  const mondayOffset = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  const monday = new Date(`${today}T12:00:00`);
  monday.setDate(monday.getDate() + mondayOffset);
  const start = monday.toISOString().slice(0, 10);
  return { start, end: today };
}

/** 한국 시간 기준 이번 달 1일~오늘 { start, end } (YYYY-MM-DD) */
export function getMonthStartEndKST(): { start: string; end: string } {
  const today = getTodayISOKST();
  const [y, m] = today.split("-");
  const start = `${y}-${m}-01`;
  return { start, end: today };
}

/** ISO 타임스탬프/날짜 문자열을 한국 시간으로 포맷 (날짜+시간) */
export function formatDateTimeKST(iso: string): string {
  return new Date(iso).toLocaleString("ko-KR", { timeZone: TZ });
}

/** ISO 날짜/타임스탬프 문자열을 한국 시간으로 포맷 (날짜만) */
export function formatDateKST(iso: string): string {
  const date = iso.includes("T") ? new Date(iso) : new Date(iso + "T12:00:00");
  return date.toLocaleDateString("ko-KR", { timeZone: TZ });
}

/** YYYY-MM-DD → "12월 23일". 올해가 아니면 연도를 붙인다. */
export function formatMonthDay(isoDate: string): string {
  const [y, m, d] = isoDate.slice(0, 10).split("-").map(Number);
  const text = `${m}월 ${d}일`;
  return y === Number(getTodayISOKST().slice(0, 4)) ? text : `${y}년 ${text}`;
}

/** 이번 달부터 거꾸로 n개월 (YYYY-MM) */
export function lastMonths(n: number): string[] {
  const [y, m] = getTodayISOKST().split("-").map(Number);
  return Array.from({ length: n }, (_, i) => new Date(Date.UTC(y, m - 1 - i, 1)).toISOString().slice(0, 7));
}

/** YYYY-MM → 그 달의 1일과 말일 */
export function monthRange(month: string): { start: string; end: string } {
  const [y, m] = month.split("-").map(Number);
  return { start: `${month}-01`, end: new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10) };
}

/** ISO 타임스탬프 → 한국 날짜 YYYY-MM-DD */
export function toISODateKST(iso: string): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(iso));
}

/** ISO 타임스탬프 → "10.12". 올해가 아니면 "2025.10.12" */
export function shortMonthDay(iso: string): string {
  const [y, m, d] = toISODateKST(iso).split("-").map(Number);
  return y === Number(getTodayISOKST().slice(0, 4)) ? `${m}.${d}` : `${y}.${m}.${d}`;
}

/** ISO 타임스탬프 → "오늘", "어제", "9월 19일" */
export function formatDayAgo(iso: string): string {
  const day = toISODateKST(iso);
  const diff = Math.round((Date.parse(getTodayISOKST()) - Date.parse(day)) / 86_400_000);
  return diff === 0 ? "오늘" : diff === 1 ? "어제" : formatMonthDay(day);
}

/** "12월 1일~31일", 달이 다르면 "12월 1일~1월 5일" */
export function formatPeriod(start: string, end: string): string {
  const last = start.slice(0, 7) === end.slice(0, 7) ? `${Number(end.slice(8, 10))}일` : formatMonthDay(end);
  return `${formatMonthDay(start)}~${last}`;
}
