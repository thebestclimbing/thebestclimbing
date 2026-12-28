"use client";

import { useState } from "react";
import { CompletionMotion } from "@/components/gamification/CompletionMotion";
import type { ClimberType } from "@/types/database";

export default function MotionReplay(props: { motionKey: string | null; routeName: string; climberType: ClimberType | null }) {
  const [plays, setPlays] = useState(0);
  return (
    <div className="mt-4 flex w-full max-w-xs flex-col items-center gap-3">
      {plays > 0 && <CompletionMotion key={plays} {...props} className="aspect-square w-full" />}
      <button type="button" onClick={() => setPlays((n) => n + 1)} className="rounded-full bg-[var(--primary-muted)] px-5 py-2 text-sm font-semibold text-[var(--primary)]">
        ▶ 완등 모션 {plays > 0 ? "한 번 더" : "보기"}
      </button>
    </div>
  );
}
