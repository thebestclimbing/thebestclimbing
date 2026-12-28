import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { syncChallenges, type Admin } from "@/lib/gamification/server";
import type { ClimberType } from "@/types/database";

/** 오늘 날짜 YYYY-MM-DD (Asia/Seoul) */
function getTodayKST(): string {
  return new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Seoul" });
}

/**
 * 출석 완료 화면에 보여줄 캐릭터와 챌린지. 출석 자체는 이미 끝났으므로 실패하면 조용히 생략한다.
 */
async function attendanceExtras(admin: Admin, profileId: string) {
  try {
    const [{ data: profile }, { count }, sync] = await Promise.all([
      admin.from("profiles").select("climber_type").eq("id", profileId).single(),
      admin
        .from("attendances")
        .select("id", { count: "exact", head: true })
        .eq("profile_id", profileId)
        .gte("attended_at", `${getTodayKST().slice(0, 7)}-01`),
      syncChallenges(admin, profileId),
    ]);
    return {
      climberType: (profile?.climber_type ?? null) as ClimberType | null,
      monthCount: count ?? null,
      achievements: sync.gained,
    };
  } catch (e) {
    console.error("[attendance] 챌린지 판정 실패:", e);
    return {};
  }
}

/**
 * POST /api/attendance
 * body: { tail4: string, profileId: string }
 * 출석 등록 (로그인 불필요, 키오스크용)
 */
export async function POST(request: Request) {
  let body: { tail4?: string; profileId?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "잘못된 요청입니다." }, { status: 400 });
  }

  const tail4 = String(body.tail4 ?? "").trim();
  const profileId = body.profileId;

  if (tail4.length !== 4) {
    return NextResponse.json(
      { error: "전화뒷4자리는 4자리여야 합니다." },
      { status: 400 }
    );
  }
  if (!profileId || typeof profileId !== "string") {
    return NextResponse.json(
      { error: "회원을 선택해 주세요." },
      { status: 400 }
    );
  }

  let supabase: ReturnType<typeof createAdminClient>;
  try {
    supabase = createAdminClient();
  } catch {
    return NextResponse.json(
      { error: "출석 등록 설정이 되어 있지 않습니다. (SUPABASE_SERVICE_ROLE_KEY)" },
      { status: 500 }
    );
  }

  // 가능하면 DB 함수로 한 번에 처리 (네트워크 왕복/중복 조회 최소화)
  async function fallbackOldLogic() {
    const { data: profiles } = await supabase.rpc("get_profiles_for_attendance", {
      p_tail4: tail4,
    });

    if (!profiles?.length) {
      return NextResponse.json({ error: "등록된 회원이 없습니다." }, { status: 404 });
    }

    const found = (profiles as {
      id: string;
      name: string;
      membership_end: string | null;
    }[]).find((p) => p.id === profileId);

    if (!found) {
      return NextResponse.json(
        { error: "해당 전화뒷4자리와 일치하는 회원이 아닙니다." },
        { status: 400 }
      );
    }

    const todayKST = getTodayKST();
    const { error: insertError } = await supabase.from("attendances").insert({
      profile_id: profileId,
      attended_at: todayKST,
    });

    if (insertError) {
      if (insertError.code === "23505") {
        return NextResponse.json({ already: true });
      }
      return NextResponse.json({ error: insertError.message }, { status: 500 });
    }

    return NextResponse.json({
      ok: true,
      profileName: found.name,
      membershipEnd: found.membership_end ?? null,
      ...(await attendanceExtras(supabase, profileId!)),
    });
  }

  try {
    // migration 013: insert_attendance_for_tail4(p_profile_id, p_tail4) -> 'ok' | 'already'
    const { data: rpcData, error } = await supabase.rpc("insert_attendance_for_tail4", {
      p_profile_id: profileId,
      p_tail4: tail4,
    });

    if (error) {
      return await fallbackOldLogic();
    }

    const result = typeof rpcData === "string" ? rpcData : null;
    if (result === "already") return NextResponse.json({ already: true });
    if (result !== "ok") return await fallbackOldLogic();

    const { data: profile } = await supabase
      .from("profiles")
      .select("name, membership_end")
      .eq("id", profileId)
      .single();

    if (!profile) {
      return NextResponse.json(
        { error: "회원 정보를 불러올 수 없습니다." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      ok: true,
      profileName: profile.name,
      membershipEnd: profile.membership_end ?? null,
      ...(await attendanceExtras(supabase, profileId)),
    });
  } catch {
    return await fallbackOldLogic();
  }
}
