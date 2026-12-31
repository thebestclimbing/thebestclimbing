import { getTodayISOKST } from "@/lib/date";
import { evaluateMember, loadLooks, syncChallenges, type Admin } from "@/lib/gamification/server";
import { notifyTitles } from "@/lib/push/titles";
import type { ClimberLook } from "@/lib/gamification/look";
import type { ChallengeView } from "@/lib/gamification/types";
import type { ClimberType } from "@/types/database";

export type AttendanceResult = {
  name: string;
  /** 오늘 이미 출석했으면 true */
  already: boolean;
  membershipEnd: string | null;
  climberType: ClimberType | null;
  look: ClimberLook;
  /** 이번 달 출석 횟수 */
  monthCount: number | null;
  /** 이번 달 출석 챌린지. 없거나 이미 받았으면 null */
  monthly: { title: string; badgeKey: string | null; current: number; target: number } | null;
  achievements: ChallengeView[];
};

/** 오늘 출석을 등록한다. 회원 확인은 부르는 쪽에서 끝내야 한다. */
export async function recordAttendance(
  admin: Admin,
  profileId: string
): Promise<{ ok: true; result: AttendanceResult } | { ok: false; status: number; error: string }> {
  const today = getTodayISOKST();
  const { data: profile } = await admin.from("profiles").select("name, membership_end, climber_type").eq("id", profileId).maybeSingle();
  if (!profile) return { ok: false, status: 404, error: "회원 정보를 불러올 수 없어요." };
  if (profile.membership_end && profile.membership_end < today) {
    return { ok: false, status: 403, error: "회원권이 끝났어요. 갱신한 뒤 다시 출석해 주세요." };
  }

  const { error } = await admin.from("attendances").insert({ profile_id: profileId, attended_at: today });
  const already = error?.code === "23505";
  if (error && !already) return { ok: false, status: 500, error: error.message };

  const look = (await loadLooks(admin, [profileId]))[profileId] ?? {};
  const result: AttendanceResult = {
    name: profile.name, already, membershipEnd: profile.membership_end ?? null,
    climberType: (profile.climber_type ?? null) as ClimberType | null, look, monthCount: null, monthly: null, achievements: [],
  };
  // 출석은 끝났으므로 아래가 실패해도 완료로 알린다
  try {
    const [{ count }, evaluation] = await Promise.all([
      admin.from("attendances").select("id", { count: "exact", head: true }).eq("profile_id", profileId).gte("attended_at", `${today.slice(0, 7)}-01`),
      already ? evaluateMember(admin, profileId) : syncChallenges(admin, profileId),
    ]);
    result.monthCount = count ?? null;
    if ("gained" in evaluation) result.achievements = evaluation.gained as ChallengeView[];
    notifyTitles(admin, profileId, result.achievements.map((c) => c.title));
    const monthly = evaluation.states.find((s) => s.badgeKey === "b04" && !s.achieved);
    if (monthly) result.monthly = { title: monthly.title, badgeKey: monthly.badgeKey, current: monthly.progress.current, target: monthly.progress.target };
  } catch (e) {
    console.error("[attendance] 챌린지 판정 실패:", e);
  }
  return { ok: true, result };
}
