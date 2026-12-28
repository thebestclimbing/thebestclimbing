import type { createAdminClient } from "@/lib/supabase/admin";
import { fetchAll } from "@/lib/supabase/fetch-all";
import { gradeRank } from "@/lib/gamification/evaluate";

export type Completer = { key: string; profileId: string; name: string; routeName: string; date: string };

type Row = {
  id: string;
  profile_id: string;
  route_id: string;
  logged_at: string;
  route: { name: string; grade_value: string; grade_detail: string } | null;
  profile: { name: string | null } | null;
};

/** 기간 안에 승인된 완등. 같은 회원의 같은 코스는 한 번만, 최근 날짜와 어려운 코스부터 */
export async function getCompletersInRange(admin: ReturnType<typeof createAdminClient>, range: { start: string; end: string }): Promise<Completer[]> {
  const rows = await fetchAll<Row>((a, b) =>
    admin
      .from("exercise_logs")
      .select("id, profile_id, route_id, logged_at, route:routes(name, grade_value, grade_detail), profile:profiles(name)")
      .eq("is_completed", true)
      .gte("logged_at", range.start)
      .lte("logged_at", range.end)
      .order("logged_at", { ascending: false })
      .order("id")
      .range(a, b)
  );
  const level = (r: Row) => (r.route ? gradeRank(`${r.route.grade_value}${r.route.grade_detail}`) : -1);
  const seen = new Set<string>();
  return rows
    .filter((r) => {
      const key = `${r.profile_id}/${r.route_id}`;
      return r.route && !seen.has(key) && seen.add(key);
    })
    .sort((a, b) => b.logged_at.localeCompare(a.logged_at) || level(b) - level(a))
    .map((r) => ({ key: r.id, profileId: r.profile_id, name: r.profile?.name ?? "-", routeName: r.route!.name, date: r.logged_at }));
}
