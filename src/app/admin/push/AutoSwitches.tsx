"use client";

import { useState } from "react";
import { card, ErrorText } from "@/components/ui/kit";
import { Switch } from "@/components/ui/Switch";
import { AUTO_KINDS, PUSH_KIND_LABELS, type AutoKind, type PushKind } from "@/lib/push/kinds";
import { setAutoPush } from "./actions";

const NOTES: Record<AutoKind, string> = {
  review: "완등 인증을 승인하거나 반려하면 그 회원에게",
  title: "출석하거나 새 챌린지를 공개해서 칭호가 생기면 그 회원에게",
  membership: "회원권이 끝나기 일주일 전과 하루 전 오전에 그 회원에게. 정지 중이면 보내지 않아요",
  request: "회원이 완등 인증을 요청하면 관리자에게",
};

export function AutoSwitches({ disabled }: { disabled: PushKind[] }) {
  const [off, setOff] = useState(disabled);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function toggle(kind: AutoKind) {
    const before = off;
    const enable = off.includes(kind);
    setOff(enable ? off.filter((k) => k !== kind) : [...off, kind]);
    setSaving(true);
    setError("");
    const res = await setAutoPush(kind, enable).catch(() => ({ ok: false as const, error: "연결이 불안정해요. 다시 해주세요." }));
    setSaving(false);
    if (res.ok) return;
    setOff(before);
    setError(res.error);
  }

  return (
    <div className={`${card} px-[18px] py-2 md:px-[22px]`}>
      <ul className="divide-y divide-[#e3e9e5]">
        {AUTO_KINDS.map((k) => (
          <li key={k} className="flex items-center justify-between gap-4 py-3.5">
            <div>
              <p className="text-[15px] font-semibold text-[var(--chalk)]">{PUSH_KIND_LABELS[k].label}</p>
              <p className="mt-0.5 text-[13px] leading-5 text-[var(--chalk-muted)]">{NOTES[k]}</p>
            </div>
            <Switch on={!off.includes(k)} label={`${PUSH_KIND_LABELS[k].label} 자동 알림`} disabled={saving} onToggle={() => toggle(k)} />
          </li>
        ))}
      </ul>
      <ErrorText>{error}</ErrorText>
    </div>
  );
}
