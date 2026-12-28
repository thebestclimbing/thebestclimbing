"use client";

import { StampBadge } from "@/components/gamification/StampBadge";
import { MOTIONS, STAMP_NAMES } from "@/lib/gamification/art";

/** 코스의 완등 모션과 스탬프 그림. 비워 두면 코스 이름이 같은 그림을 자동으로 쓴다. */
export default function RouteArtFields({ name, grade, motionKey, stampKey, onMotion, onStamp }: {
  name: string;
  grade: string;
  motionKey: string;
  stampKey: string;
  onMotion: (key: string) => void;
  onStamp: (key: string) => void;
}) {
  return (
    <>
      <div>
        <label htmlFor="route-motion" className="mb-1 block text-sm text-[var(--chalk-muted)]">완등 모션</label>
        <select id="route-motion" value={motionKey} onChange={(e) => onMotion(e.target.value)} className="input-base">
          <option value="">자동 (이름으로 찾기)</option>
          {Object.entries(MOTIONS).map(([key, m]) => <option key={key} value={key}>{m.label}</option>)}
        </select>
      </div>
      <div>
        <label htmlFor="route-stamp" className="mb-1 block text-sm text-[var(--chalk-muted)]">스탬프 그림</label>
        <div className="flex items-center gap-2">
          <select id="route-stamp" value={stampKey} onChange={(e) => onStamp(e.target.value)} className="input-base">
            <option value="">자동 (이름으로 찾기)</option>
            {Object.entries(STAMP_NAMES).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select>
          <StampBadge name={name || "?"} grade={grade} stampKey={stampKey || null} count={1} className="w-12" />
        </div>
      </div>
    </>
  );
}
