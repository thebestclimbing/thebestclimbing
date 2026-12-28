"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { recheckGamification } from "@/components/gamification/GamificationGate";
import { card } from "@/components/ui/kit";
import { setAllowTease } from "./actions";

export function TeaseSwitch({ initial }: { initial: boolean }) {
  const router = useRouter();
  const [on, setOn] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function toggle() {
    const next = !on;
    setOn(next);
    setSaving(true);
    setError("");
    const res = await setAllowTease(next).catch(() => ({ ok: false as const, error: "연결이 불안정해요. 다시 해주세요." }));
    setSaving(false);
    if (!res.ok) {
      setOn(!next);
      setError(res.error);
      return;
    }
    if (next) recheckGamification();
    router.refresh();
  }

  return (
    <section className={`${card} flex min-h-[103px] items-center justify-between gap-4 px-[18px] py-4 md:px-[22px]`}>
      <div>
        <h2 className="text-[15px] font-semibold text-[var(--chalk)]">놀림 칭호 받기</h2>
        <p className="mt-1 text-[13px] text-[var(--chalk-muted)]">끄면 놀리는 챌린지가 나오지 않습니다</p>
        {error && <p role="alert" className="mt-1 text-[13px] text-[#d63b40]">{error}</p>}
      </div>
      <button type="button" role="switch" aria-checked={on} aria-label="놀림 칭호 받기" disabled={saving} onClick={toggle}
        className={`relative h-[30px] w-[52px] shrink-0 rounded-full transition disabled:opacity-60 ${on ? "bg-[var(--primary)]" : "bg-[#cfd6d2]"}`}>
        <span className={`absolute left-[3px] top-[3px] h-6 w-6 rounded-full bg-white transition-transform ${on ? "translate-x-[22px]" : ""}`} />
      </button>
    </section>
  );
}
