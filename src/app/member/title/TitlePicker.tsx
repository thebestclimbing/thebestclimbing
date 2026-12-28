"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ChallengeBadge } from "@/components/gamification/ChallengeBadge";
import { refreshMemberBadges } from "@/components/gamification/member-badges";
import { button, card } from "@/components/ui/kit";
import { setTitle } from "../actions";

export type TitleOption = {
  key: string;
  title: string;
  note: string;
  badgeKey: string | null;
  choice: { challengeId: string } | { scoreTier: number };
};

export default function TitlePicker({ name, options, current }: { name: string; options: TitleOption[]; current: string | null }) {
  const router = useRouter();
  const [picked, setPicked] = useState(current);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const option = options.find((o) => o.key === picked);

  async function save() {
    setSaving(true);
    setError("");
    const res = await setTitle(option?.choice ?? null).catch(() => ({ ok: false as const, error: "연결이 끊겼어요. 다시 시도해 주세요." }));
    setSaving(false);
    if (!res.ok) return setError(res.error);
    refreshMemberBadges();
    router.back();
    router.refresh();
  }

  const rows = [...options, { key: null, title: "칭호 없음", note: "", badgeKey: null }];
  return (
    <div className="grid gap-4 md:grid-cols-2 md:grid-rows-[auto_1fr] md:items-start md:gap-x-[30px]">
      <section className={`${card} p-[18px] md:p-[22px]`}>
        <h2 className="text-[18px] font-semibold text-[var(--chalk)]">미리보기</h2>
        <p className="mt-3 text-center text-[18px] font-semibold text-[var(--chalk)] md:font-display md:text-[28px] md:font-normal" aria-live="polite">{name}{option && ` · ${option.title}`}</p>
        <p className="mt-3 text-center text-[13px] text-[var(--chalk-muted)]">랭킹과 글에 이렇게 보여요</p>
      </section>
      <div role="radiogroup" aria-label="대표 칭호" className={`${card} divide-y divide-[#e3e9e5] px-[18px] py-3 md:col-start-2 md:row-span-2 md:row-start-1 md:px-[22px]`}>
        {rows.map((o) => (
          <button key={o.key ?? "none"} type="button" role="radio" aria-checked={picked === o.key} disabled={saving} onClick={() => setPicked(o.key)} className="flex min-h-[76px] w-full items-center gap-3 py-2 text-left">
            {o.key ? <ChallengeBadge badgeKey={o.badgeKey} title="" className="w-[46px]" /> : <span aria-hidden className="h-[44px] w-[44px] shrink-0 rounded-full border-2 border-dashed border-[#cfd6d2] bg-[#f3f5f4]" />}
            <span className="min-w-0 flex-1">
              <span className="block text-[15px] font-semibold text-[var(--chalk)]">{o.title}</span>
              {o.note && <span className="mt-0.5 block text-[13px] text-[var(--chalk-muted)]">{o.note}</span>}
            </span>
            {picked === o.key && <span className="text-[13px] font-semibold text-[var(--primary)]">선택</span>}
          </button>
        ))}
      </div>
      <div>
        {error && <p role="alert" className="mb-3 text-[14px] text-[#d13438]">{error}</p>}
        <button type="button" disabled={saving} onClick={save} className={button.primary}>{saving ? "저장 중..." : "저장하기"}</button>
      </div>
    </div>
  );
}
