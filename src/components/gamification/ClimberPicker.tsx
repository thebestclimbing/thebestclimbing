"use client";

import { useState } from "react";
import { setClimber } from "@/app/member/actions";
import { CLIMBER_LABELS } from "@/lib/gamification/art";
import type { ClimberLook } from "@/lib/gamification/look";
import type { ClimberType } from "@/types/database";
import { Climber } from "./Climber";
import { LookEditor } from "./LookEditor";
import { refreshMemberBadges } from "./member-badges";
import { Scene, sceneButton } from "./Scene";

/** 클라이머 고르기 → 색 꾸미기. 이미 고른 회원은 꾸미기부터 시작한다. */
export function ClimberPicker({ initial = null, initialLook = {}, onDone, onCancel }: {
  initial?: ClimberType | null;
  initialLook?: ClimberLook;
  onDone: (type: ClimberType, look: ClimberLook) => void;
  onCancel?: () => void;
}) {
  const [picked, setPicked] = useState<ClimberType | null>(initial);
  const [look, setLook] = useState<ClimberLook>(initialLook);
  const [step, setStep] = useState<"type" | "look">(initial ? "look" : "type");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function save() {
    if (!picked) return;
    setSaving(true);
    setError("");
    const res = await setClimber(picked, look).catch(() => ({ ok: false as const, error: "연결이 끊겼어요. 다시 시도해 주세요." }));
    setSaving(false);
    if (!res.ok) return setError(res.error);
    refreshMemberBadges();
    onDone(picked, look);
  }

  if (step === "look" && picked) {
    return (
      <Scene
        key="look"
        tone="plain"
        label="클라이머 꾸미기"
        footer={
          <>
            {error && <p role="alert" className="text-center text-sm text-[#d63b40] md:basis-full">{error}</p>}
            <button type="button" className={`${sceneButton()} md:basis-0!`} onClick={save} disabled={saving}>
              {saving ? "저장 중..." : initial ? "이 모습으로 저장하기" : "이 모습으로 시작하기"}
            </button>
            <div className="flex gap-2.5 md:contents">
              <button type="button" className={`${sceneButton("ghost")} min-w-0 shrink! md:basis-0!`} onClick={() => setStep("type")} disabled={saving}>{initial ? "클라이머 바꾸기" : "이전"}</button>
              {initial && onCancel && <button type="button" className={`${sceneButton("ghost")} min-w-0 shrink! md:basis-0!`} onClick={onCancel} disabled={saving}>취소</button>}
            </div>
          </>
        }
      >
        <h2 className="text-2xl font-display text-[var(--chalk)]">내 색으로 꾸며요</h2>
        <p className="mt-2 text-sm text-[var(--chalk-muted)]">모자부터 초크백까지 색을 골라 보세요</p>
        <LookEditor type={picked} look={look} onChange={setLook} />
      </Scene>
    );
  }

  return (
    <Scene
      key="type"
      tone="plain"
      label="클라이머 고르기"
      footer={
        <>
          <button type="button" className={sceneButton()} onClick={() => setStep("look")} disabled={!picked}>다음</button>
          {onCancel && <button type="button" className={sceneButton("ghost")} onClick={onCancel}>{initial ? "취소" : "나중에 고를게요"}</button>}
        </>
      }
    >
      <h2 className="text-2xl font-display text-[var(--chalk)]">나의 클라이머를 골라요</h2>
      <p className="mt-2 text-sm text-[var(--chalk-muted)] md:hidden">완등 모션과 랭킹에 이 모습으로 나와요</p>
      <div className="mt-6 grid w-full max-w-sm grid-cols-2 gap-3 md:mt-5 md:max-w-none md:rounded-[24px] md:bg-white md:p-[22px] md:shadow-[0_6px_20px_rgba(23,60,38,.07)]" role="radiogroup" aria-label="클라이머">
        {(["female", "male"] as const).map((type) => {
          const on = picked === type;
          return (
            <button
              key={type}
              type="button"
              role="radio"
              aria-checked={on}
              aria-label={CLIMBER_LABELS[type].name}
              onClick={() => setPicked(type)}
              className={`flex flex-col items-center gap-3 rounded-3xl border-[3px] bg-white px-2 py-5 shadow-sm transition md:bg-[var(--primary-muted)] md:pb-4 md:shadow-none ${on ? "border-[var(--primary)]" : "border-transparent"}`}
            >
              <Climber type={type} look={look} pose="cheer" className="h-44 w-auto md:h-[268px]" />
              <span className={`rounded-full px-4 py-1.5 text-sm font-semibold ${on ? "bg-[var(--primary)] text-white" : "bg-[var(--surface-muted)] text-[var(--chalk-muted)]"}`}>
                {CLIMBER_LABELS[type].color}
              </span>
            </button>
          );
        })}
      </div>
      <p className="mt-6 text-xs md:hidden text-[var(--chalk-muted)]">마이에서 언제든 바꿀 수 있어요</p>
    </Scene>
  );
}
