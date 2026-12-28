"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { setTitle } from "@/app/member/actions";
import type { ChallengeView } from "@/lib/gamification/types";
import { ChallengeBadge } from "./ChallengeBadge";
import { refreshMemberBadges } from "./member-badges";
import { Pill, Scene, sceneButton } from "./Scene";

export function AchievementScene({ challenge, onDone }: { challenge: ChallengeView; onDone: () => void }) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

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
          {error && <p className="text-center text-sm text-red-600">{error}</p>}
          <button type="button" className={sceneButton()} onClick={wear} disabled={saving}>
            {saving ? "다는 중..." : "대표 칭호로 달기"}
          </button>
          <button type="button" className={sceneButton("ghost")} onClick={onDone}>나중에 할게요</button>
        </>
      }
    >
      <Pill>챌린지 달성</Pill>
      <motion.div
        className="my-4"
        initial={{ rotate: -18, scale: 0.4, opacity: 0 }}
        animate={{ rotate: [-18, 12, -8, 4, 0], scale: 1, opacity: 1 }}
        transition={{ duration: 0.9 }}
        style={{ transformOrigin: "50% 0%" }}
      >
        <ChallengeBadge badgeKey={challenge.badgeKey} title={challenge.title} className="w-44" />
      </motion.div>
      <p className="text-sm font-medium text-[var(--chalk-muted)]">{challenge.title}</p>
      <p className="mt-1 text-2xl font-display text-[var(--chalk)]">{challenge.message || challenge.title}</p>
      {challenge.description && <p className="mt-3 text-sm text-[var(--chalk-muted)]">{challenge.description}</p>}
    </Scene>
  );
}
