"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Climber } from "@/components/gamification/Climber";
import { ClimberBanner } from "@/components/gamification/ClimberBanner";
import { ClimberPicker } from "@/components/gamification/ClimberPicker";
import { button, card } from "@/components/ui/kit";
import type { ClimberLook } from "@/lib/gamification/look";
import type { ClimberType } from "@/types/database";

export function MemberClimberCard({ name, climberType, look, title }: { name: string; climberType: ClimberType | null; look: ClimberLook; title: string | null }) {
  const router = useRouter();
  const [picking, setPicking] = useState(false);
  return (
    <section aria-label="내 클라이머" className={`${card} p-[18px] md:p-[22px]`}>
      <ClimberBanner className="h-[150px] md:h-[240px]">
        <Climber type={climberType} look={look} pose="wave" className="absolute bottom-[5%] left-1/2 h-[85%] w-auto -translate-x-1/2" />
      </ClimberBanner>
      <h2 className="my-3.5 break-keep text-center text-[18px] font-semibold text-[var(--chalk)]">{title ? `${name} · ${title}` : name}</h2>
      <div className="grid grid-cols-2 gap-2.5">
        <button type="button" onClick={() => setPicking(true)} className={button.soft}>{climberType ? "클라이머 꾸미기" : "클라이머 고르기"}</button>
        <Link href="/member/title" className={button.soft}>칭호 바꾸기</Link>
      </div>
      {picking && <ClimberPicker initial={climberType} initialLook={look} onCancel={() => setPicking(false)} onDone={() => { setPicking(false); router.refresh(); }} />}
    </section>
  );
}
