import { getTodayISOKST } from "@/lib/date";

type Range = { year: number; start_month: number; end_month: number };
const now = () => { const [year, month] = getTodayISOKST().split("-").map(Number); return year * 12 + month; };

export const seasonStarted = (s: Range) => s.year * 12 + s.start_month <= now();
export const seasonEnded = (s: Range) => s.year * 12 + s.end_month < now();
