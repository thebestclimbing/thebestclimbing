import type { ClimberLook } from "@/lib/gamification/look";
import type { MemberBadge } from "@/lib/gamification/types";
import type { ClimberType } from "@/types/database";
import { ChallengeBadge } from "./ChallengeBadge";
import { ClimberFace } from "./Climber";

/** 캐릭터 얼굴. 아직 고르지 않은 회원은 이름 첫 글자 */
export function MemberFace({ type, look, name, size = 42 }: { type: ClimberType | null | undefined; look?: ClimberLook | null; name: string; size?: number }) {
  return (
    <span aria-hidden className="flex shrink-0 items-center justify-center rounded-full bg-[var(--primary-muted)] font-semibold text-[var(--primary)]" style={{ width: size, height: size }}>
      {type ? <ClimberFace type={type} look={look} className="h-full w-full" /> : name.trim().slice(0, 1)}
    </span>
  );
}

/** 순위 목록에서 이름 앞에 두는 그림. 칭호 배지, 없으면 얼굴 */
export function MemberMark({ badge, name, size = 42 }: { badge: MemberBadge | null | undefined; name: string; size?: number }) {
  if (!badge?.title) return <MemberFace type={badge?.climberType} look={badge?.look} name={name} size={size} />;
  return <span className="shrink-0" style={{ width: size }}><ChallengeBadge badgeKey={badge.badgeKey} title={badge.title} className="w-full" /></span>;
}
