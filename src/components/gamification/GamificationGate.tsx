"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { markNoticesSeen } from "@/app/member/actions";
import type { ChallengeView, MeResponse } from "@/lib/gamification/types";
import { AchievementScene } from "./AchievementScene";
import { ChallengeBadge } from "./ChallengeBadge";
import { ClimberPicker } from "./ClimberPicker";
import { NoticeScene } from "./NoticeScene";
import { Pill, Scene, sceneButton } from "./Scene";

/** 키오스크, 로그인, 관리자, 상점, 게임 화면에서는 띄우지 않는다. */
const QUIET = ["/attendance", "/login", "/member/register", "/admin", "/shop", "/games"];
const RECHECK_MS = 60_000;
const RECHECK_EVENT = "gamification-recheck";

/** 새 칭호가 생겼을 수 있는 동작 뒤에 부르면 안내를 바로 다시 확인한다. */
export function recheckGamification() {
  window.dispatchEvent(new Event(RECHECK_EVENT));
}

const SKIP_KEY = "climber_pick_skipped";

/** 접속했을 때 순서대로: 캐릭터 고르기 → 완등 인증 결과 → 소급으로 받은 칭호 */
export function GamificationGate() {
  const pathname = usePathname();
  const quiet = QUIET.some((p) => pathname === p || pathname.startsWith(`${p}/`));
  const [me, setMe] = useState<Extract<MeResponse, { loggedIn: true }> | null>(null);
  const checkedAt = useRef(0);
  const [recheck, setRecheck] = useState(0);
  useEffect(() => {
    const onRecheck = () => {
      checkedAt.current = 0;
      setRecheck((n) => n + 1);
    };
    window.addEventListener(RECHECK_EVENT, onRecheck);
    return () => window.removeEventListener(RECHECK_EVENT, onRecheck);
  }, []);

  useEffect(() => {
    if (quiet || Date.now() - checkedAt.current < RECHECK_MS) return;
    let alive = true;
    fetch("/api/me", { cache: "no-store" })
      .then((res) => (res.ok ? (res.json() as Promise<MeResponse>) : null))
      .then((data) => {
        if (!alive || !data?.loggedIn) return;
        // 로그인 전에는 기록하지 않아, 로그인 직후 화면 이동에서 바로 다시 확인한다
        checkedAt.current = Date.now();
        setMe(data);
      })
      .catch(() => {});
    return () => { alive = false; };
  }, [pathname, quiet, recheck]);

  const [skipped, setSkipped] = useState(false);
  if (quiet || !me) return null;

  const alreadySkipped = skipped || (typeof window !== "undefined" && sessionStorage.getItem(SKIP_KEY) === "1");
  if (!me.climberType && !alreadySkipped) {
    return (
      <ClimberPicker
        onDone={(climberType) => setMe({ ...me, climberType })}
        onCancel={() => {
          sessionStorage.setItem(SKIP_KEY, "1");
          setSkipped(true);
        }}
      />
    );
  }
  if (me.notices.length > 0) {
    return (
      <NoticeScene
        notices={me.notices}
        onClose={() => {
          markNoticesSeen(me.notices.map((n) => n.id)).catch(() => {});
          setMe({ ...me, notices: [] });
        }}
      />
    );
  }
  const done = () => setMe({ ...me, gained: [] });
  if (me.gained.length === 1) return <AchievementScene challenge={me.gained[0]} onDone={done} />;
  if (me.gained.length > 1) return <GainedSummary challenges={me.gained} onClose={done} />;
  return null;
}

function GainedSummary({ challenges, onClose }: { challenges: ChallengeView[]; onClose: () => void }) {
  return (
    <Scene
      tone="gold"
      label="받은 칭호"
      footer={
        <>
          <Link href="/member/title" className={sceneButton()} onClick={onClose}>대표 칭호 고르기</Link>
          <button type="button" className={sceneButton("ghost")} onClick={onClose}>나중에 할게요</button>
        </>
      }
    >
      <Pill>챌린지 달성</Pill>
      <h2 className="mt-3 text-2xl font-display text-[var(--chalk)]">그동안의 기록으로<br />칭호 {challenges.length}개를 받았어요</h2>
      <ul className="mt-6 grid grid-cols-3 gap-x-3 gap-y-5">
        {challenges.map((c) => (
          <li key={c.id} className="flex flex-col items-center gap-1">
            <ChallengeBadge badgeKey={c.badgeKey} title={c.title} className="w-20" />
            <span className="text-xs font-semibold text-[var(--chalk)]">{c.title}</span>
          </li>
        ))}
      </ul>
    </Scene>
  );
}
