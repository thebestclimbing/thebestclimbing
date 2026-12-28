"use client";

import { useState } from "react";
import { CompletionMotion } from "@/components/gamification/CompletionMotion";
import { button } from "@/components/ui/kit";
import type { ClimberType } from "@/types/database";

export default function MotionReplay(props: { motionKey: string | null; routeName: string; climberType: ClimberType | null }) {
  const [plays, setPlays] = useState(0);
  return (
    <>
      <CompletionMotion key={plays} {...props} className="aspect-[309/197] w-full rounded-3xl md:aspect-[4/3]" />
      <button type="button" onClick={() => setPlays((n) => n + 1)} className={`${button.soft} mt-3`}>완등 모션 다시 보기</button>
    </>
  );
}
