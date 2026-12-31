"use client";

import { useState } from "react";
import { CompletionMotion } from "@/components/gamification/CompletionMotion";
import { button } from "@/components/ui/kit";
import type { ClimberLook } from "@/lib/gamification/look";
import type { ClimberType } from "@/types/database";

export default function MotionReplay(props: { motionKey: string | null; routeName: string; climberType: ClimberType | null; look?: ClimberLook }) {
  const [plays, setPlays] = useState(0);
  return (
    <>
      <CompletionMotion key={plays} {...props} className="aspect-[39/46] w-full rounded-3xl md:aspect-[4/3]" />
      <button type="button" onClick={() => setPlays((n) => n + 1)} className={`${button.soft} mt-3`}>완등 모션 다시 보기</button>
    </>
  );
}
