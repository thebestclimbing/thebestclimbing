"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { motion } from "framer-motion";
import { MISSED_IMAGES, routeMotion } from "@/lib/gamification/art";
import type { LogResult } from "@/lib/gamification/types";
import type { ClimberType } from "@/types/database";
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

  const home = homeLink && result.achievements.length === 0 && <Link href="/" className={`${sceneButton("ghost")} md:hidden!`}>홈으로</Link>;
  const waiting = (
    <div className="rounded-2xl bg-[var(--primary-muted)] p-4 text-left md:basis-full md:rounded-[24px] md:bg-white md:p-[22px]">
      <p className="text-sm md:text-[18px] font-semibold text-[var(--chalk)]">완등 인증을 기다리는 중</p>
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
        wide="lg"
        label={`${route.name} 완등`}
        footer={
          <>
            <div className="hidden md:block">
              <p className="text-[13px] text-[var(--chalk-muted)]">{again ? "또 완등" : stamp ? "첫 완등" : "완등"}</p>
              <h2 className="mt-2 font-display text-[42px] leading-[50px] text-[var(--chalk)]">{route.name}</h2>
            </div>
            <p className="text-center text-[15px] font-bold text-[var(--chalk)] md:text-left md:font-normal">{routeMotion(route.motionKey, route.name).caption}</p>
            <div className="grid grid-cols-2 gap-2.5">
              <Fact label="난이도" value={route.grade} />
              <Fact label={unit} value={`${route.total}개`} />
            </div>
            {stamp ? (
              <>
                <p className="hidden text-[13px] text-[var(--chalk-muted)] md:block">점수와 순위는 센터가 완등을 인증하면 반영됩니다.</p>
                <div className="flex gap-2.5 md:flex-col">
                  <Link href={`/board/new?type=climb&log=${result.logId}`} className={`${sceneButton("soft")} md:order-2! min-w-0 shrink! md:w-full! md:shrink-0! md:basis-auto!`}>자랑하기</Link>
                  <button type="button" className={`${sceneButton()} md:order-1! min-w-0 shrink! md:w-full! md:shrink-0! md:basis-auto!`} onClick={next}>스탬프 찍기</button>
                </div>
              </>
            ) : (
              <>
                {waiting}
                <button type="button" className={sceneButton()} onClick={closeOrNext}>확인</button>
                {home}
              </>
            )}
          </>
        }
      >
        <CompletionMotion motionKey={route.motionKey} routeName={route.name} climberType={result.climberType} className="absolute! inset-0 md:relative! md:h-[min(560px,calc(100dvh-200px))] md:w-full" />
        <Pill>{again ? "또 완등" : stamp ? "첫 완등" : "완등"}</Pill>
        <h2 className={`${outlined} md:hidden`}>{route.name}</h2>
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
            className="my-6 md:mb-4 md:mt-3"
            initial={{ scale: 2.4, opacity: 0, rotate: 14 }}
            animate={{ scale: [2.4, 0.92, 1], opacity: 1, rotate: 0 }}
            transition={{ duration: 0.5, delay: 0.15 }}
          >
            <StampBadge name={route.name} grade={route.grade} stampKey={route.stampKey} count={stamp.count} className="w-52 md:w-[150px]" />
          </motion.div>
          <h2 className="text-[26px] font-display text-[var(--chalk)]">{again ? `${route.name} ${stamp.count}번째 완등!` : `${route.name} 완등!`}</h2>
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
        wide="md"
        label="아깝다"
        footer={
          <>
            <h2 className="hidden text-center font-display text-[42px] leading-[50px] text-[var(--chalk)] md:block">아깝다!</h2>
            <p className="text-center text-[18px] font-bold text-[var(--chalk)] md:font-semibold">
              {left <= 3 ? `딱 ${unit} ${left}개 남았어요!` : `${unit} ${left}개 남았어요`}
            </p>
            <p className="hidden text-center text-[14px] text-[var(--chalk-muted)] md:block">오늘 기록 {result.progress}/{route.total}</p>
            <div className="grid grid-cols-2 gap-2.5 md:hidden">
              <Fact label="오늘 기록" value={`${result.progress}/${route.total}${unit}`} />
              <Fact label={`남은 ${unit}`} value={`${left}개`} />
            </div>
            {hasAchievements ? (
              <button type="button" className={sceneButton()} onClick={next}>다음</button>
            ) : (
              <>
                <div className="flex gap-2.5 md:flex-col">
                  <button type="button" className={`${sceneButton(onRetry ? "soft" : "primary")} px-2! md:order-2! min-w-0 shrink! md:w-full! md:shrink-0! md:basis-auto!`} onClick={onClose}>
                    {onRetry ? "다른 코스 기록하기" : "확인"}
                  </button>
                  {onRetry && <button type="button" className={`${sceneButton()} md:order-1! min-w-0 shrink! md:w-full! md:shrink-0! md:basis-auto!`} onClick={onRetry}>다시 도전</button>}
                </div>
                {home}
              </>
            )}
          </>
        }
      >
        <MissedPicture climberType={result.climberType} />
        <Pill>다음엔 꼭</Pill>
        <h2 className={`${outlined} md:hidden`}>아깝다!</h2>
      </Scene>
    );
  }

  const achievement = result.achievements[step - scenes.length];
  if (step < scenes.length) return scenes[step];
  if (!achievement) return null;
  const isLast = step - scenes.length === result.achievements.length - 1;
  return <AchievementScene key={achievement.id} challenge={achievement} onDone={isLast ? onClose : next} />;
}

/** 그림 위에 얹는 테두리 글자 */
const outlined = "relative z-10 mt-2 font-display text-[40px] leading-[50px] text-white [paint-order:stroke_fill] [-webkit-text-stroke:8px_#3b2415]";

function MissedPicture({ climberType }: { climberType: ClimberType | null }) {
  const image = MISSED_IMAGES[climberType ?? "female"];
  return (
    <div className="absolute inset-0 overflow-hidden md:relative md:h-[380px] md:w-full md:rounded-[20px]">
      {image ? <Image src={image} alt="" fill unoptimized className="object-cover object-bottom" /> : (
        <>
          <Image src="/gamification/wall.webp" alt="" fill unoptimized className="object-cover object-[60%_70%]" />
          <motion.div className="absolute inset-x-0 bottom-[6%] flex justify-center" initial={{ y: -160, rotate: -30 }} animate={{ y: [-160, 0, -18, 0], rotate: [-30, 8, 0, 0] }} transition={{ duration: 0.9 }}>
            <Climber type={climberType} pose="oops" className="h-56 w-auto" />
          </motion.div>
        </>
      )}
    </div>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-[var(--primary-muted)] px-3 py-2.5 text-center md:bg-transparent md:p-0 md:text-left">
      <p className="text-xs md:text-[13px] text-[var(--chalk-muted)]">{label}</p>
      <p className="font-display text-[20px] leading-7 text-[var(--primary)] md:text-[28px] md:leading-10 md:text-[var(--chalk)]">{value}</p>
    </div>
  );
}
