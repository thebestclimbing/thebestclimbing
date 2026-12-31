"use client";

import type { ReactNode } from "react";
import { ClimberFace } from "./Climber";
import { useMemberBadge } from "./member-badges";

/** 이름 옆 칭호. 칭호가 없으면 아무것도 그리지 않는다. */
export function MemberTitle({ profileId }: { profileId: string | null | undefined }) {
  const badge = useMemberBadge(profileId);
  if (!badge?.title) return null;
  return (
    <span className="ml-1.5 inline-block whitespace-nowrap rounded-full bg-[#e7f3ea] px-2 py-0.5 align-middle text-[11px] font-medium leading-4 text-[#117c46]">
      {badge.title}
    </span>
  );
}

/** 캐릭터를 고른 회원은 캐릭터 얼굴, 아니면 기존 이니셜(children) */
export function MemberAvatar({ profileId, className, children }: {
  profileId: string | null | undefined;
  className: string;
  children: ReactNode;
}) {
  const badge = useMemberBadge(profileId);
  return badge?.climberType ? <ClimberFace type={badge.climberType} look={badge.look} className={className} /> : <>{children}</>;
}
