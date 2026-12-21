import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getRankPointLeaders, getRankPointLeadersPaginated } from "@/lib/rank-point-leaders";

type SeasonInfo = { id: string; year: number; half: string };

/** season 파라미터가 있으면 그대로 조회, 없으면 오늘 날짜 기준 현재 활성 시즌(indoor)을 찾아서 반환 */
async function resolveSeason(seasonParam: string | null): Promise<SeasonInfo | null> {
  let supabase;
  try {
    supabase = createAdminClient();
  } catch {
    return null;
  }

  if (seasonParam) {
    const { data: season } = await supabase
      .from("rank_seasons")
      .select("id, year, half")
      .eq("id", seasonParam)
      .single();
    return season ? { id: season.id, year: season.year, half: season.half } : null;
  }

  const { data: seasons } = await supabase
    .from("rank_seasons")
    .select("id, year, half, start_month, end_month")
    .eq("rank_type", "indoor");
  if (!seasons || seasons.length === 0) return null;
  const now = new Date();
  const todayYear = now.getFullYear();
  const todayMonth = now.getMonth() + 1;
  const match = seasons.find(
    (s) => s.year === todayYear && todayMonth >= s.start_month && todayMonth <= s.end_month
  );
  const picked = match ?? seasons[0];
  return { id: picked.id, year: picked.year, half: picked.half };
}

/**
 * GET /api/rank-point-leaders
 * - ?season=<id> : 랭킹을 집계할 시즌 (없으면 현재 활성 시즌)
 * - ?limit=N : 상위 N명 (메인 위젯용), 응답 { leaders, seasonId, seasonYear, seasonHalf }
 * - ?page=N&size=M : 페이지네이션, 응답 { leaders, total, seasonId, seasonYear, seasonHalf }
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const pageParam = searchParams.get("page");
  const sizeParam = searchParams.get("size");
  const limitParam = searchParams.get("limit");
  const season = await resolveSeason(searchParams.get("season"));

  if (!season) {
    return NextResponse.json({ leaders: [], total: 0 });
  }

  if (pageParam != null && sizeParam != null) {
    const page = Math.max(1, parseInt(pageParam, 10) || 1);
    const size = Math.min(100, Math.max(1, parseInt(sizeParam, 10) || 20));
    const q = searchParams.get("q")?.trim() || undefined;
    const { leaders, total } = await getRankPointLeadersPaginated(season.id, page, size, q);
    return NextResponse.json({ leaders, total, seasonId: season.id, seasonYear: season.year, seasonHalf: season.half });
  }

  const limit = Math.min(500, Math.max(1, parseInt(limitParam ?? "3", 10) || 3));
  const leaders = await getRankPointLeaders(season.id, limit);
  return NextResponse.json({ leaders, seasonId: season.id, seasonYear: season.year, seasonHalf: season.half });
}
