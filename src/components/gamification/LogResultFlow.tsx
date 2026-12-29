"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { requestCompletion } from "@/app/exercise/actions";
import { routeMotion } from "@/lib/gamification/art";
import { SCENES } from "@/lib/gamification/scenes";
import type { LogResult } from "@/lib/gamification/types";
import { AchievementScene } from "./AchievementScene";
import { CompletionMotion } from "./CompletionMotion";
import { recheckGamification } from "./GamificationGate";
import { Pill, Scene, sceneButton } from "./Scene";
import { SceneStage } from "./SceneStage";
import { StampBadge } from "./StampBadge";

/**
 * 기록 저장 후 이어지는 화면.
 * 완등: 모션 → 스탬프와 인증 요청(외벽은 모션 화면에서 요청) → 받은 챌린지 / 미완등: 아깝다 → 받은 챌린지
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
  const [request, setRequest] = useState(result.request);
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState("");
  const asked = useRef(false);
  // 요청으로 스탬프가 찍히면서 받은 칭호는 이 화면이 닫힌 뒤에 알린다
  useEffect(() => () => { if (asked.current) recheckGamification(); }, []);

  async function ask() {
    setAsking(true);
    setError("");
    const res = await requestCompletion(result.kind, result.logId)
      .catch(() => ({ ok: false as const, error: "연결이 끊겼어요. 다시 시도해 주세요." }));
    setAsking(false);
    if (!res.ok) return setError(res.error);
    asked.current = true;
    setRequest("pending");
  }

  const home = homeLink && result.achievements.length === 0 && <Link href="/" className={`${sceneButton("ghost")} md:hidden!`}>홈으로</Link>;
  const needed = request === "needed";
  const [noteTitle, noteBody] = {
    needed: ["완등 인증을 요청할까요?", result.points != null ? `센터가 인증하면 ${result.points}점과 순위가 반영돼요.` : "센터가 인증하면 기록에 반영돼요."],
    pending: ["완등 인증을 기다리는 중", result.points != null ? `센터가 인증하면 ${result.points}점과 순위가 반영돼요.` : "센터가 인증하면 기록에 반영돼요."],
    certified: ["이번 시즌에 인증받은 코스", "다시 요청하지 않아도 완등으로 기록돼요."],
  }[request];
  const note = (
    <div className="rounded-2xl bg-[var(--primary-muted)] p-4 text-left md:basis-full md:rounded-[24px] md:bg-white md:p-[22px]">
      <p className="text-sm md:text-[18px] font-semibold text-[var(--chalk)]">{noteTitle}</p>
      <p className="mt-0.5 text-xs text-[var(--chalk-muted)]">
        {noteBody}
      </p>
      {error && <p role="alert" className="mt-2 text-[13px] text-[#d13438]">{error}</p>}
    </div>
  );

  const askButton = <button type="button" className={sceneButton()} disabled={asking} onClick={ask}>{asking ? "요청하는 중..." : "완등 인증 요청하기"}</button>;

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
                {request !== "certified" && <p className="hidden text-[13px] text-[var(--chalk-muted)] md:block">점수와 순위는 센터가 완등을 인증하면 반영됩니다.</p>}
                <div className="flex gap-2.5 md:flex-col">
                  {/* 자랑할 기록은 인증을 요청한 완등부터 고를 수 있다 */}
                  {!needed && <Link href={`/board/new?type=climb&log=${result.logId}`} className={`${sceneButton("soft")} md:order-2! min-w-0 shrink! md:w-full! md:shrink-0! md:basis-auto!`}>자랑하기</Link>}
                  <button type="button" className={`${sceneButton()} md:order-1! min-w-0 shrink! md:w-full! md:shrink-0! md:basis-auto!`} onClick={next}>{needed ? "다음" : "스탬프 찍기"}</button>
                </div>
              </>
            ) : (
              <>
                {note}
                {needed && askButton}
                <button type="button" className={sceneButton(needed ? "soft" : "primary")} disabled={asking} onClick={closeOrNext}>{needed ? "나중에 할게요" : "확인"}</button>
                {!needed && home}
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
              {note}
              {needed && askButton}
              <button type="button" className={sceneButton(needed ? "soft" : "primary")} disabled={asking} onClick={closeOrNext}>
                {needed ? "나중에 할게요" : hasAchievements ? "다음" : "다른 코스 기록하기"}
              </button>
              {result.request === "needed" && !needed && (
                <Link href={`/board/new?type=climb&log=${result.logId}`} className={sceneButton("soft")}>자랑하기</Link>
              )}
              {!needed && !hasAchievements && (
                <Link href="/exercise/stamps" className={sceneButton("soft")} onClick={onClose}>스탬프 모아 보기</Link>
              )}
              {!needed && home}
            </>
          }
        >
          <Pill>{again ? "또 완등" : "첫 완등"}</Pill>
          <motion.div
            key={needed ? "before" : "after"}
            className="my-6 md:mb-4 md:mt-3"
            initial={needed ? false : { scale: 2.4, opacity: 0, rotate: 14 }}
            animate={needed ? {} : { scale: [2.4, 0.92, 1], opacity: 1, rotate: 0 }}
            transition={{ duration: 0.5, delay: 0.15 }}
          >
            <StampBadge name={route.name} grade={route.grade} stampKey={route.stampKey} count={needed ? stamp.count - 1 : stamp.count} pending={request === "pending" && !again} className="w-52 md:w-[150px]" />
          </motion.div>
          <h2 className="text-[26px] font-display text-[var(--chalk)]">{again ? `${route.name} ${stamp.count}번째 완등!` : `${route.name} 완등!`}</h2>
          <p className="mt-2 text-sm text-[var(--chalk-muted)]">
            {needed ? "인증을 요청하면 스탬프가 찍혀요" : again ? "스탬프에 완등한 횟수가 올라가요" : `${stamp.total}개 중 ${stamp.collected}개를 모았어요`}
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
        <div className="absolute inset-0 overflow-hidden md:relative md:h-[380px] md:w-full md:rounded-[20px]">
          <SceneStage name="missed" scene={SCENES.missed} climberType={result.climberType} />
        </div>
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

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-[var(--primary-muted)] px-3 py-2.5 text-center md:bg-transparent md:p-0 md:text-left">
      <p className="text-xs md:text-[13px] text-[var(--chalk-muted)]">{label}</p>
      <p className="font-display text-[20px] leading-7 text-[var(--primary)] md:text-[28px] md:leading-10 md:text-[var(--chalk)]">{value}</p>
    </div>
  );
}
