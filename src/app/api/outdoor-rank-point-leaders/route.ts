import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getOutdoorRankPointLeaders, getOutdoorRankPointLeadersPaginated } from "@/lib/outdoor-rank-point-leaders";

/** season 파라미터가 없으면 오늘 날짜 기준 현재 활성 시즌(outdoor)을 찾아서 반환 */
async function resolveSeasonId(seasonParam: string | null): Promise<string | null> {
  if (seasonParam) return seasonParam;
  let supabase;
  try {
    supabase = createAdminClient();
  } catch {
    return null;
  }
  const { data: seasons } = await supabase
    .from("rank_seasons")
    .select("id, year, start_month, end_month")
    .eq("rank_type", "outdoor");
  if (!seasons || seasons.length === 0) return null;
  const now = new Date();
  const todayYear = now.getFullYear();
  const todayMonth = now.getMonth() + 1;
  const match = seasons.find(
    (s) => s.year === todayYear && todayMonth >= s.start_month && todayMonth <= s.end_month
  );
  return (match ?? seasons[0]).id;
}

/**
 * GET /api/outdoor-rank-point-leaders
 * - ?season=<id> : 랭킹을 집계할 시즌 (없으면 현재 활성 시즌)
 * - ?limit=N : 상위 N명 (메인 위젯용), 응답 { leaders }
 * - ?page=N&size=M : 페이지네이션, 응답 { leaders, total }
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const pageParam = searchParams.get("page");
  const sizeParam = searchParams.get("size");
  const limitParam = searchParams.get("limit");
  const seasonId = await resolveSeasonId(searchParams.get("season"));

  if (!seasonId) {
    return NextResponse.json({ leaders: [], total: 0 });
  }

  if (pageParam != null && sizeParam != null) {
    const page = Math.max(1, parseInt(pageParam, 10) || 1);
    const size = Math.min(100, Math.max(1, parseInt(sizeParam, 10) || 20));
    const q = searchParams.get("q")?.trim() || undefined;
    const { leaders, total } = await getOutdoorRankPointLeadersPaginated(seasonId, page, size, q);
    return NextResponse.json({ leaders, total, seasonId });
  }

  const limit = Math.min(500, Math.max(1, parseInt(limitParam ?? "3", 10) || 3));
  const leaders = await getOutdoorRankPointLeaders(seasonId, limit);
  return NextResponse.json({ leaders, seasonId });
}
