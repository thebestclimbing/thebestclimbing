"use client";

import { motion, useReducedMotion } from "framer-motion";
import { routeMotion } from "@/lib/gamification/art";
import type { ClimberLook } from "@/lib/gamification/look";
import type { ClimberType } from "@/types/database";
import { Climber } from "./Climber";
import { MotionStage } from "./MotionStage";

const COLORS = ["#ffcf33", "#ff6b6b", "#4dabf7", "#b197fc", "#69db7c", "#ff922b"];
/** 렌더마다 바뀌지 않도록 정해 둔 색종이 위치 */
const CONFETTI = Array.from({ length: 22 }, (_, i) => ({
  left: (i * 37) % 100,
  delay: (i % 7) * 0.12,
  color: COLORS[i % COLORS.length],
  turn: i % 2 ? 260 : -260,
}));

/** 완등 모션 (약 3초). 코스 전용 장면이 있으면 그 장면, 없으면 내 캐릭터가 나온다. */
export function CompletionMotion({ motionKey, routeName, climberType, look, className = "" }: {
  motionKey: string | null;
  routeName: string;
  climberType: ClimberType | null;
  look?: ClimberLook | null;
  className?: string;
}) {
  const still = useReducedMotion();
  const { key } = routeMotion(motionKey, routeName);
  return (
    <div className={`relative isolate overflow-hidden bg-gradient-to-b from-[#a9dfc0] to-[#5cb887] ${className}`}>
      {key !== "default" ? (
        <MotionStage key={key} name={key} climberType={climberType} look={look} />
      ) : (
        <div className="absolute inset-0 flex items-end justify-center">
          <motion.div
            className="flex h-[72%] items-center"
            initial={still ? false : { y: "110%" }}
            animate={still ? undefined : { y: ["110%", "-8%", "0%", "-10%", "0%", "-6%", "0%"], rotate: [0, -4, 0, 5, 0, -3, 0] }}
            transition={{ duration: 2.8, times: [0, 0.28, 0.42, 0.56, 0.7, 0.84, 1] }}
          >
            <Climber type={climberType} look={look} pose="cheer" className="h-full w-auto" />
          </motion.div>
        </div>
      )}
      {!still && key === "default" &&
        CONFETTI.map((c, i) => (
          <motion.span
            key={i}
            aria-hidden
            className="absolute top-0 h-3 w-2 rounded-sm"
            style={{ left: `${c.left}%`, background: c.color }}
            initial={{ y: -20, opacity: 0 }}
            animate={{ y: 420, opacity: [0, 1, 1, 0], rotate: c.turn }}
            transition={{ duration: 2.2, delay: 0.5 + c.delay, ease: "easeIn" }}
          />
        ))}
    </div>
  );
}
