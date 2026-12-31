"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { setTitle } from "@/app/member/actions";
import type { ChallengeView, HomeSummary } from "@/lib/gamification/types";
import { newLogHref } from "@/lib/new-log-href";
import { ChallengeBadge } from "./ChallengeBadge";
import { Climber } from "./Climber";
import { refreshMemberBadges } from "./member-badges";
import { Pill, Scene, sceneButton } from "./Scene";

export function AchievementScene({ challenge, onDone }: { challenge: ChallengeView; onDone: () => void }) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const [me, setMe] = useState<HomeSummary | null>(null);
  useEffect(() => {
    let alive = true;
    fetch("/api/me/home", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).then((d) => { if (alive) setMe(d?.summary ?? null); }).catch(() => {});
    return () => { alive = false; };
  }, []);
  const suggestion = me?.suggestion;

  async function wear() {
    setSaving(true);
    const res = await setTitle({ challengeId: challenge.id }).catch(() => ({ ok: false as const, error: "연결이 끊겼어요. 다시 시도해 주세요." }));
    setSaving(false);
    if (!res.ok) return setError(res.error);
    refreshMemberBadges();
    onDone();
  }

  return (
    <Scene
      tone="gold"
      label={`챌린지 달성: ${challenge.title}`}
      footer={
        <>
          {error && <p className="text-center text-sm text-[#d63b40] md:basis-full">{error}</p>}
          {suggestion && (
            <Link href={newLogHref({ route: suggestion.id })} onClick={onDone} className="flex items-center gap-3 rounded-2xl bg-[var(--primary-muted)] px-4 py-2.5 md:hidden">
              <Climber type={me.climberType} look={me.look} pose="cheer" className="h-14 w-auto" />
              <span className="min-w-0 text-left">
                <span className="block truncate text-[15px] font-semibold text-[var(--chalk)]">다음은 {suggestion.name} 어때요?</span>
                <span className="block text-[13px] text-[var(--chalk-muted)]">{suggestion.grade}{suggestion.point != null && ` · ${suggestion.point}점`}</span>
              </span>
            </Link>
          )}
          <button type="button" className={sceneButton()} onClick={wear} disabled={saving}>
            {saving ? "다는 중..." : "대표 칭호로 달기"}
          </button>
          <button type="button" className={sceneButton("ghost")} onClick={onDone}>나중에 할게요</button>
        </>
      }
    >
      <Pill>챌린지 달성</Pill>
      <motion.div
        className="my-4 md:mt-0"
        initial={{ rotate: -18, scale: 0.4, opacity: 0 }}
        animate={{ rotate: [-18, 12, -8, 4, 0], scale: 1, opacity: 1 }}
        transition={{ duration: 0.9 }}
        style={{ transformOrigin: "50% 0%" }}
      >
        <ChallengeBadge badgeKey={challenge.badgeKey} title={challenge.title} className="w-44 md:w-[172px]" />
      </motion.div>
      <p className="text-sm font-medium text-[var(--chalk-muted)]">{challenge.title}</p>
      <p className="mt-1 text-[26px] font-display text-[var(--chalk)]">{challenge.message || challenge.title}</p>
      {challenge.description && <p className="mt-3 text-sm text-[var(--chalk-muted)]">{challenge.description}</p>}
    </Scene>
  );
}
