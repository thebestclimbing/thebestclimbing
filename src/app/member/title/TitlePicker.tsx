"use client";

import { useState } from "react";
import { ChallengeBadge } from "@/components/gamification/ChallengeBadge";
import { refreshMemberBadges } from "@/components/gamification/member-badges";
import { setTitle } from "../actions";

export type TitleOption = {
  key: string;
  title: string;
  note: string;
  badgeKey: string | null;
  choice: { challengeId: string } | { scoreTier: number };
};

export default function TitlePicker({ options, current }: { options: TitleOption[]; current: string | null }) {
  const [worn, setWorn] = useState(current);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function wear(key: string | null, choice: TitleOption["choice"] | null) {
    if (saving || key === worn) return;
    const prev = worn;
    setWorn(key);
    setSaving(true);
    setError("");
    const res = await setTitle(choice).catch(() => ({ ok: false as const, error: "연결이 끊겼어요. 다시 시도해 주세요." }));
    setSaving(false);
    if (!res.ok) {
      setWorn(prev);
      setError(res.error);
      return;
    }
    refreshMemberBadges();
  }

  const row = (on: boolean) =>
    `flex w-full items-center gap-4 rounded-2xl border-2 bg-white px-4 py-3 text-left transition ${on ? "border-[var(--primary)]" : "border-transparent shadow-sm"}`;

  return (
    <>
      {error && <p className="mb-3 text-sm text-red-600">{error}</p>}
      <div role="radiogroup" aria-label="대표 칭호" className="flex flex-col gap-2">
        {options.map((o) => (
          <button key={o.key} type="button" role="radio" aria-checked={worn === o.key} disabled={saving} onClick={() => wear(o.key, o.choice)} className={row(worn === o.key)}>
            <ChallengeBadge badgeKey={o.badgeKey} title="" className="w-12" />
            <span className="flex-1">
              <span className="block font-semibold text-[var(--chalk)]">{o.title}</span>
              <span className="block text-xs text-[var(--chalk-muted)]">{o.note}</span>
            </span>
            {worn === o.key && <span className="text-sm font-semibold text-[var(--primary)]">달고 있어요</span>}
          </button>
        ))}
        <button type="button" role="radio" aria-checked={worn === null} disabled={saving} onClick={() => wear(null, null)} className={row(worn === null)}>
          <span className="py-2 font-semibold text-[var(--chalk-muted)]">칭호 없음</span>
        </button>
      </div>
    </>
  );
}
