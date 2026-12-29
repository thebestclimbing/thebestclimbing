import type { createAdminClient } from "@/lib/supabase/admin";
import { fetchAll } from "@/lib/supabase/fetch-all";
import { getMonthStartEndKST } from "@/lib/date";
import { effectiveProgressCount } from "@/lib/exercise-holds";

type Admin = ReturnType<typeof createAdminClient>;

type Total = { total: number };

export type KingKind = "hold" | "attendance" | "clip";
export type KingLeader = { id: string; rank: number; name: string; count: number };

const SOURCE = {
  hold: { table: "exercise_logs", date: "logged_at", columns: "profile_id, round_trip_count, progress:progress_hold_count, route:routes(total:hold_count)" },
  clip: { table: "outdoor_exercise_logs", date: "logged_at", columns: "profile_id, round_trip_count, progress:progress_clip_count, route:outdoor_routes(total:clip_count)" },
  attendance: { table: "attendances", date: "attended_at", columns: "profile_id" },
} as const;

/** 기간 안의 상위 회원. 홀드·클립은 왕복을 포함한 합계, 출석은 횟수. 기본은 이번 달 */
export async function getKings(admin: Admin, kind: KingKind, range = getMonthStartEndKST(), limit = 3): Promise<KingLeader[]> {
  const { table, date, columns } = SOURCE[kind];
  const rows = await fetchAll<{ profile_id: string; progress?: number; round_trip_count?: number; route?: Total | Total[] | null }>((a, b) =>
    admin.from(table).select(columns).gte(date, range.start).lte(date, range.end).order("id").range(a, b)
  );
  const sums = new Map<string, number>();
  for (const r of rows) {
    const route = Array.isArray(r.route) ? r.route[0] : r.route;
    const n = kind === "attendance" ? 1 : effectiveProgressCount(r.progress ?? 0, r.round_trip_count ?? 0, route?.total ?? 0);
    sums.set(r.profile_id, (sums.get(r.profile_id) ?? 0) + n);
  }
  const sorted = [...sums].filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]);
  const top = sorted.slice(0, limit);
  if (top.length === 0) return [];
  const { data, error } = await admin.from("profiles").select("id, name").in("id", top.map(([id]) => id));
  if (error) throw new Error(error.message);
  const names = new Map((data ?? []).map((p) => [p.id as string, p.name as string | null]));
  return top.map(([id, count]) => ({ id, count, name: names.get(id) ?? "", rank: sorted.findIndex(([, n]) => n === count) + 1 }));
}
