"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Climber } from "@/components/gamification/Climber";
import { ClimberPicker } from "@/components/gamification/ClimberPicker";
import { recheckGamification } from "@/components/gamification/GamificationGate";
import type { ClimberType } from "@/types/database";
import { setAllowTease } from "./actions";

export function MemberClimberCard({ climberType, title, allowTease }: { climberType: ClimberType | null; title: string | null; allowTease: boolean }) {
  const router = useRouter();
  const [picking, setPicking] = useState(false);
  const [tease, setTease] = useState(allowTease);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function toggle() {
    const next = !tease;
    setTease(next);
    setSaving(true);
    setError("");
    const res = await setAllowTease(next).catch(() => ({ ok: false as const, error: "연결이 끊겼어요. 다시 시도해 주세요." }));
    setSaving(false);
    if (!res.ok) {
      setTease(!next);
      setError(res.error);
      return;
    }
    if (next) recheckGamification();
    router.refresh();
  }

  return (
    <section className="renewal card mb-4 overflow-hidden rounded-2xl" aria-label="내 클라이머">
      <div className="flex items-end gap-4 bg-gradient-to-br from-[#bfe8cf] to-[#6cc393] px-6 pt-5">
        {climberType && <Climber type={climberType} pose="wave" className="h-36 w-auto" />}
        <div className="flex-1 pb-5">
          <p className="text-xs text-[#12291d]/70">대표 칭호</p>
          <p className="text-lg font-black text-[#12291d]">{title ?? "칭호 없음"}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={() => setPicking(true)} className="rounded-full bg-white px-3.5 py-1.5 text-xs font-semibold text-[#0d5c35]">{climberType ? "클라이머 바꾸기" : "클라이머 고르기"}</button>
            <Link href="/member/title" className="rounded-full bg-[#0d5c35] px-3.5 py-1.5 text-xs font-semibold text-white">칭호 바꾸기</Link>
          </div>
        </div>
      </div>
      <div className="flex items-center justify-between gap-4 px-6 py-4">
        <div>
          <p className="font-medium text-[var(--chalk)]">놀림 칭호 받기</p>
          <p className="text-xs text-[var(--chalk-muted)]">끄면 장난스러운 챌린지가 나오지 않고, 받은 놀림 칭호도 빠져요</p>
          {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={tease}
          aria-label="놀림 칭호 받기"
          disabled={saving}
          onClick={toggle}
          className={`relative h-7 w-12 shrink-0 rounded-full transition disabled:opacity-60 ${tease ? "bg-[var(--primary)]" : "bg-[#cfd6d2]"}`}
        >
          <span className={`absolute left-1 top-1 h-5 w-5 rounded-full bg-white transition-transform ${tease ? "translate-x-5" : ""}`} />
        </button>
      </div>
      {picking && (
        <ClimberPicker
          initial={climberType}
          onCancel={() => setPicking(false)}
          onDone={() => {
            setPicking(false);
            router.refresh();
          }}
        />
      )}
    </section>
  );
}
