import { NextResponse } from "next/server";
import { getRanking, loadSeasons, pickSeason } from "@/lib/rankings";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * GET /api/rank-point-leaders?limit=N
 * 진행 중인 시즌의 센터랭크 상위 N명 (메인용). 0점은 빼고 준다.
 * 반환: { leaders: { id, rank, name, point, count }[] }
 */
export async function GET(request: Request) {
  const limit = Math.min(100, Math.max(1, Number(new URL(request.url).searchParams.get("limit")) || 3));
  try {
    const admin = createAdminClient();
    const season = pickSeason(await loadSeasons(admin, "indoor"));
    const ranking = season ? await getRanking(admin, "indoor", season.id) : [];
    return NextResponse.json({ leaders: ranking.filter((r) => r.point > 0).slice(0, limit) });
  } catch (e) {
    console.error("[rank-point-leaders]", e);
    return NextResponse.json({ error: "순위를 불러오지 못했습니다." }, { status: 500 });
  }
}
