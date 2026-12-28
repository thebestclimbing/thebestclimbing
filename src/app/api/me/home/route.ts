import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { getHomeSummary } from "@/lib/gamification/server";

/** GET /api/me/home — 홈의 내 정보 (캐릭터, 칭호, 순위, 챌린지, 스탬프) */
export async function GET() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ loggedIn: false, summary: null });
  try {
    return NextResponse.json({ loggedIn: true, summary: await getHomeSummary(createAdminClient(), user.id) });
  } catch (e) {
    console.error("[GET /api/me/home]", e);
    return NextResponse.json({ loggedIn: true, summary: null });
  }
}
