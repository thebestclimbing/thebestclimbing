import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { getHomeSummary } from "@/lib/gamification/server";

/** GET /api/me/home — 홈 상단 카드 (캐릭터, 칭호, 최근 스탬프, 도전 중인 챌린지) */
export async function GET() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ summary: null });
  try {
    return NextResponse.json({ summary: await getHomeSummary(createAdminClient(), user.id) });
  } catch (e) {
    console.error("[GET /api/me/home]", e);
    return NextResponse.json({ summary: null });
  }
}
