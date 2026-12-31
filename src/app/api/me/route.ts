import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { dropStaleScoreTitle, loadLooks, syncIfStale } from "@/lib/gamification/server";
import type { MeResponse, ReviewNotice } from "@/lib/gamification/types";

/** GET /api/me — 접속했을 때 띄울 것들: 캐릭터 선택 여부, 완등 승인/반려 안내, 소급으로 받은 칭호 */
export async function GET() {
  const loggedOut: MeResponse = { loggedIn: false };
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json(loggedOut);

  try {
    const admin = createAdminClient();
    const [{ data: profile, error }, { data: notices }] = await Promise.all([
      admin.from("profiles").select("climber_type, challenges_synced_at, title_score_tier").eq("id", user.id).single(),
      admin
        .from("member_notices")
        .select("id, kind, payload")
        .eq("profile_id", user.id)
        .is("seen_at", null)
        .order("created_at")
        .limit(100),
    ]);
    if (error || !profile) throw new Error(error?.message ?? "프로필 없음");
    const [gained, , looks] = await Promise.all([
      syncIfStale(admin, user.id, profile.challenges_synced_at),
      dropStaleScoreTitle(admin, user.id, profile.title_score_tier),
      loadLooks(admin, [user.id]),
    ]);
    const body: MeResponse = {
      loggedIn: true,
      climberType: profile.climber_type,
      look: looks[user.id] ?? {},
      notices: (notices ?? []) as ReviewNotice[],
      gained,
    };
    return NextResponse.json(body);
  } catch (e) {
    // 안내 팝업은 부가 기능이라 실패해도 앱 사용을 막지 않는다
    console.error("[GET /api/me]", e);
    return NextResponse.json(loggedOut);
  }
}
