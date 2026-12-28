"use client";

import { useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { routeMotion } from "@/lib/gamification/art";
import type { LogResult } from "@/lib/gamification/types";
import { AchievementScene } from "./AchievementScene";
import { Climber } from "./Climber";
import { CompletionMotion } from "./CompletionMotion";
import { Pill, Scene, sceneButton } from "./Scene";
import { StampBadge } from "./StampBadge";

/**
 * 기록 저장 후 이어지는 화면.
 * 완등: 모션 → 스탬프(실내만) → 받은 챌린지 / 미완등: 아깝다 → 받은 챌린지
 */
export function LogResultFlow({ result, onClose, onRetry, homeLink = false }: {
  result: LogResult;
  onClose: () => void;
  /** 같은 코스로 다시 기록하기 */
  onRetry?: () => void;
  /** 마지막 화면에 "홈으로"를 보여준다 */
  homeLink?: boolean;
}) {
  const [step, setStep] = useState(0);
  const { route, stamp } = result;
  const unit = result.kind === "outdoor" ? "클립" : "홀드";
  const left = route.total - result.progress;
  const next = () => setStep((s) => s + 1);

  const home = homeLink && result.achievements.length === 0 && <Link href="/" className={sceneButton("ghost")}>홈으로</Link>;
  const waiting = (
    <div className="rounded-2xl bg-[var(--primary-muted)] p-4 text-left">
      <p className="text-sm font-semibold text-[var(--chalk)]">완등 인증을 기다리는 중</p>
      <p className="mt-0.5 text-xs text-[var(--chalk-muted)]">
        {result.points != null ? `센터가 인증하면 ${result.points}점과 순위가 반영돼요.` : "센터가 인증하면 기록에 반영돼요."}
      </p>
    </div>
  );

  const scenes = [];
  const hasAchievements = result.achievements.length > 0;
  const closeOrNext = hasAchievements ? next : onClose;

  if (result.completed) {
    const again = stamp != null && stamp.count > 1;
    scenes.push(
      <Scene
        key="motion"
        tone="mint"
        label={`${route.name} 완등`}
        footer={
          <>
            <p className="text-center font-bold text-[var(--chalk)]">{routeMotion(route.motionKey, route.name).caption}</p>
            <div className="grid grid-cols-2 gap-2.5">
              <Fact label="난이도" value={route.grade} />
              <Fact label={unit} value={`${route.total}개`} />
            </div>
            {!stamp && waiting}
            <button type="button" className={sceneButton()} onClick={stamp ? next : closeOrNext}>
              {stamp ? "스탬프 찍기" : "확인"}
            </button>
            {!stamp && home}
          </>
        }
      >
        <Pill>{again ? "또 완등" : stamp ? "첫 완등" : "완등"}</Pill>
        <h2 className="mb-4 mt-2 text-3xl font-display text-[var(--chalk)]">{route.name}</h2>
        <CompletionMotion motionKey={route.motionKey} routeName={route.name} climberType={result.climberType} className="aspect-square max-h-[46vh] w-full max-w-sm" />
      </Scene>
    );
    if (stamp) {
      scenes.push(
        <Scene
          key="stamp"
          tone="gold"
          label={`${route.name} 스탬프`}
          footer={
            <>
              {waiting}
              <button type="button" className={sceneButton()} onClick={closeOrNext}>
                {hasAchievements ? "다음" : "다른 코스 기록하기"}
              </button>
              {!hasAchievements && (
                <Link href="/exercise/stamps" className={sceneButton("soft")} onClick={onClose}>스탬프 모아 보기</Link>
              )}
              {home}
            </>
          }
        >
          <Pill>{again ? "또 완등" : "첫 완등"}</Pill>
          <motion.div
            className="my-6"
            initial={{ scale: 2.4, opacity: 0, rotate: 14 }}
            animate={{ scale: [2.4, 0.92, 1], opacity: 1, rotate: 0 }}
            transition={{ duration: 0.5, delay: 0.15 }}
          >
            <StampBadge name={route.name} grade={route.grade} stampKey={route.stampKey} count={stamp.count} className="w-52" />
          </motion.div>
          <h2 className="text-2xl font-display text-[var(--chalk)]">{again ? `${route.name} ${stamp.count}번째 완등!` : `${route.name} 완등!`}</h2>
          <p className="mt-2 text-sm text-[var(--chalk-muted)]">
            {again ? "스탬프에 완등한 횟수가 올라가요" : `${stamp.total}개 중 ${stamp.collected}개를 모았어요`}
          </p>
        </Scene>
      );
    }
  } else {
    scenes.push(
      <Scene
        key="missed"
        tone="wall"
        label="아깝다"
        footer={
          <>
            <p className="text-center font-bold text-[var(--chalk)]">
              {left <= 3 ? `딱 ${unit} ${left}개 남았어요!` : `${unit} ${left}개 남았어요`}
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              <Fact label="오늘 기록" value={`${result.progress}/${route.total}`} />
              <Fact label={`남은 ${unit}`} value={`${left}개`} />
            </div>
            {hasAchievements ? (
              <button type="button" className={sceneButton()} onClick={next}>다음</button>
            ) : (
              <>
                {onRetry && <button type="button" className={sceneButton()} onClick={onRetry}>다시 도전</button>}
                <button type="button" className={sceneButton(onRetry ? "soft" : "primary")} onClick={onClose}>
                  {onRetry ? "다른 코스 기록하기" : "확인"}
                </button>
                {home}
              </>
            )}
          </>
        }
      >
        <Pill>다음엔 꼭</Pill>
        <h2 className="mt-2 text-4xl font-display text-white [text-shadow:0_3px_0_#3b2415,0_0_10px_#3b2415]">아깝다!</h2>
        <motion.div className="mt-6" initial={{ y: -160, rotate: -30 }} animate={{ y: [-160, 0, -18, 0], rotate: [-30, 8, 0, 0] }} transition={{ duration: 0.9 }}>
          <Climber type={result.climberType} pose="oops" className="h-56 w-auto" />
        </motion.div>
      </Scene>
    );
  }

  const achievement = result.achievements[step - scenes.length];
  if (step < scenes.length) return scenes[step];
  if (!achievement) return null;
  const isLast = step - scenes.length === result.achievements.length - 1;
  return <AchievementScene key={achievement.id} challenge={achievement} onDone={isLast ? onClose : next} />;
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-[var(--primary-muted)] px-3 py-2.5 text-center">
      <p className="text-xs text-[var(--chalk-muted)]">{label}</p>
      <p className="font-bold text-[var(--primary)]">{value}</p>
    </div>
  );
}
