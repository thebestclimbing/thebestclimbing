import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getMemberBadges } from "@/lib/gamification/server";

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/** GET /api/member-badges?ids=a,b — 이름 옆에 붙일 캐릭터와 칭호 */
export async function GET(request: Request) {
  const ids = [...new Set((new URL(request.url).searchParams.get("ids") ?? "").split(","))].filter((id) => UUID.test(id)).slice(0, 100);
  try {
    return NextResponse.json({ badges: await getMemberBadges(createAdminClient(), ids) });
  } catch (e) {
    console.error("[GET /api/member-badges]", e);
    return NextResponse.json({ badges: {} });
  }
}
