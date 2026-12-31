"use client";

import { useEffect, useRef, useState } from "react";
import COLORS from "@/lib/gamification/climber-colors.json";
import { LOOK_COLORS, LOOK_PARTS, randomLook, type ClimberLook, type LookPart } from "@/lib/gamification/look";
import type { ClimberType } from "@/types/database";
import { Climber } from "./Climber";

const hex = (rgb: number[]) => `#${rgb.map((c) => c.toString(16).padStart(2, "0")).join("")}`;
/** 여자 옷은 흰색과 민트가 섞여 있다 */
const MIXED_TOP = "linear-gradient(#fff 50%, #a5dfc3 50%)";

const swatch = (on: boolean) =>
  `relative mx-auto block h-9 w-9 rounded-full shadow-[inset_0_0_0_1px_rgba(23,37,29,.16)] outline-offset-2 ${on ? "outline-[3px] outline-[var(--primary)]" : "outline-0 focus-within:outline-2 focus-within:outline-[var(--chalk-muted)] focus-visible:outline-2 focus-visible:outline-[var(--chalk-muted)]"}`;
const action = "h-11 rounded-2xl bg-[var(--primary-muted)] text-[14px] font-semibold text-[var(--primary)] transition hover:brightness-95";

/** 클라이머 색 고르기: 미리보기, 부위 탭, 색 */
export function LookEditor({ type, look, onChange }: { type: ClimberType; look: ClimberLook; onChange: (look: ClimberLook) => void }) {
  const [part, setPart] = useState<LookPart>("hat");
  const { mark, label } = LOOK_PARTS.find((p) => p.key === part)!;
  const picked = look[part];
  const preset = LOOK_COLORS.some((c) => c.hex === picked);
  const original = part === "top" && type === "female" ? MIXED_TOP : hex(COLORS[`${type}-cheer`][mark]);

  function pick(color: string | null) {
    const next = { ...look };
    if (color) next[part] = color;
    else delete next[part];
    onChange(next);
  }

  return (
    <div className="mt-4 grid w-full max-w-sm gap-3 md:mt-5 md:max-w-none md:grid-cols-[230px_1fr] md:gap-5">
      <div className="flex h-[min(286px,30dvh)] items-center justify-center rounded-3xl bg-[#e6f4eb] py-3 md:h-[340px]">
        <Climber type={type} look={look} pose="cheer" alt="미리보기" className="h-full w-auto" />
      </div>
      <div className="flex flex-col gap-4 rounded-3xl bg-white p-4 shadow-[0_6px_20px_rgba(23,60,38,.07)] md:justify-center md:p-[22px]">
        <div role="radiogroup" aria-label="꾸밀 부위" className="grid grid-cols-5 rounded-2xl bg-[var(--surface-muted)] p-1">
          {LOOK_PARTS.map((p) => (
            <button
              key={p.key}
              type="button"
              role="radio"
              aria-checked={p.key === part}
              onClick={() => setPart(p.key)}
              className={`h-11 whitespace-nowrap rounded-xl text-[14px] font-semibold transition ${p.key === part ? "bg-[var(--primary)] text-white" : "text-[var(--chalk-muted)] hover:text-[var(--chalk)]"}`}
            >
              {p.label}
            </button>
          ))}
        </div>
        <div role="group" aria-label={`${label} 색`} className="grid grid-cols-7 items-center gap-y-3">
          <button type="button" aria-pressed={!picked} onClick={() => pick(null)} className="col-span-2 flex items-center gap-1 whitespace-nowrap rounded-full text-[11px] font-medium text-[var(--chalk)]">
            <span className={`${swatch(!picked)} ml-0.5 mr-0 shrink-0 min-[380px]:ml-1`} style={{ background: original }} />
            원래 색
          </button>
          {LOOK_COLORS.map((c) => (
            <button key={c.hex} type="button" aria-label={c.name} aria-pressed={picked === c.hex} onClick={() => pick(c.hex)} className={swatch(picked === c.hex)} style={{ background: c.hex }} />
          ))}
          <CustomColor key={part} label={`${label} 색 직접 고르기`} value={picked ?? "#ff6b5e"} on={!!picked && !preset} onPick={pick} />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button type="button" className={action} onClick={() => onChange(randomLook())}>섞기</button>
          <button type="button" className={action} onClick={() => onChange({})}>모두 원래 색</button>
        </div>
      </div>
    </div>
  );
}

/** 색 고르는 창에서 끄는 동안에는 값이 쏟아지므로 잠깐 멈췄을 때만 넘긴다 */
function CustomColor({ label, value, on, onPick }: { label: string; value: string; on: boolean; onPick: (color: string) => void }) {
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  return (
    <label className={`${swatch(on)} cursor-pointer`} style={{ background: on ? value : "conic-gradient(#e5383b, #ffd02e, #23a55a, #4db4ff, #8a4fdc, #ff86b8, #e5383b)" }}>
      <input
        key={value}
        type="color"
        aria-label={label}
        defaultValue={value}
        onChange={(e) => {
          const color = e.target.value;
          clearTimeout(timer.current);
          timer.current = setTimeout(() => onPick(color), 120);
        }}
        className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
      />
    </label>
  );
}
