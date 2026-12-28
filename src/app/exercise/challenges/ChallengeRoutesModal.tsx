"use client";

import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { ChallengeBadge } from "@/components/gamification/ChallengeBadge";
import { StampIcon } from "@/components/gamification/StampBadge";
import { button, Tag } from "@/components/ui/kit";
import type { ChallengeState } from "@/lib/gamification/types";
import type { ChallengeDetail } from "./details";

/** 받은 챌린지를 누르면 어떤 코스로 받았는지 보여준다. */
export default function ChallengeRoutesModal({ challenge, detail, onClose }: {
  challenge: ChallengeState;
  detail: ChallengeDetail;
  onClose: () => void;
}) {
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    panel.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = overflow;
      document.removeEventListener("keydown", onKey);
      opener?.focus();
    };
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-[100] flex items-end justify-center bg-[#17251d]/65 p-5 md:items-center" onClick={onClose}>
      <div ref={panel} tabIndex={-1} role="dialog" aria-modal="true" aria-label={`${challenge.title} 받은 기록`} onClick={(e) => e.stopPropagation()}
        className="flex max-h-full w-full max-w-[480px] flex-col overflow-hidden rounded-[24px] bg-white outline-none md:max-h-[720px]">
        <div className="flex shrink-0 items-center gap-4 bg-[var(--primary-muted)] px-[18px] py-5 md:px-6">
          <ChallengeBadge badgeKey={challenge.badgeKey} title="" className="w-[84px] md:w-[96px]" />
          <div className="min-w-0">
            <h2 className="font-display text-[24px] leading-8 text-[var(--chalk)] md:text-[28px] md:leading-9">{challenge.title}</h2>
            <p className="mt-1 text-[13px] text-[#4b5a52] md:text-[14px]">{challenge.description}</p>
          </div>
        </div>
        {detail.heading ? (
          <>
            <p className="flex shrink-0 items-center justify-between px-[18px] pb-1 pt-4 text-[15px] font-semibold text-[var(--chalk)] md:px-6">
              {detail.heading}<span className="font-display text-[18px] text-[var(--primary)]">{detail.routes.length}개</span>
            </p>
            <ul className="min-h-0 flex-1 divide-y divide-[#e3e9e5] overflow-y-auto overscroll-contain px-[18px] md:px-6">
              {detail.routes.map((r) => (
                <li key={r.id}>
                  <Link href={`/exercise/stamps/${r.id}`} className="flex min-h-[72px] items-center gap-3 py-2">
                    <StampIcon name={r.name} stampKey={r.stampKey} />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline gap-1.5">
                        <span className="truncate text-[15px] font-semibold text-[var(--chalk)]">{r.name}</span>
                        <span className="shrink-0 text-[12px] text-[var(--chalk-muted)]">{r.info}</span>
                      </span>
                      <span className="mt-0.5 block text-[13px] text-[var(--chalk-muted)]">{r.note}</span>
                    </span>
                    {r.tag && <Tag muted={r.tag === "인증 대기"}>{r.tag}</Tag>}
                    <ChevronRight className="h-4 w-4 shrink-0 text-[#a9b2ad]" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p className="px-6 pb-3 pt-7 text-center text-[14px] text-[var(--chalk-muted)]">코스가 아니라 출석으로 받은 챌린지예요</p>
        )}
        <div className="shrink-0 px-[18px] pb-[18px] pt-3 md:px-6 md:pb-6">
          <button type="button" onClick={onClose} className={button.primary}>닫기</button>
        </div>
      </div>
    </div>
  );
}
