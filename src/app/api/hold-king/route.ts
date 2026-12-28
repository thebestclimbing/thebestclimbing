import { NextResponse } from "next/server";
import { getKings } from "@/lib/kings";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * GET /api/hold-king
 * 이달(한국 시간 기준) 진행한 홀드 수(왕복 포함) 상위 3명
 * 반환: { leaders: { id: string; rank: number; name: string; count: number }[] }
 */
export async function GET() {
  try {
    return NextResponse.json({ leaders: await getKings(createAdminClient(), "hold") });
  } catch (e) {
    console.error("[hold-king]", e);
    return NextResponse.json({ error: "기록왕을 불러오지 못했습니다." }, { status: 500 });
  }
}
