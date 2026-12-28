"use client";

import Image from "next/image";
import { motion, useReducedMotion } from "framer-motion";
import { routeMotion } from "@/lib/gamification/art";
import type { ClimberType } from "@/types/database";
import { Climber } from "./Climber";

const COLORS = ["#ffcf33", "#ff6b6b", "#4dabf7", "#b197fc", "#69db7c", "#ff922b"];
/** 렌더마다 바뀌지 않도록 정해 둔 색종이 위치 */
const CONFETTI = Array.from({ length: 22 }, (_, i) => ({
  left: (i * 37) % 100,
  delay: (i % 7) * 0.12,
  color: COLORS[i % COLORS.length],
  turn: i % 2 ? 260 : -260,
}));

/** 완등 모션 (약 3초). 코스 전용 그림이 있으면 그 그림, 없으면 내 캐릭터가 나온다. */
export function CompletionMotion({ motionKey, routeName, climberType, className = "" }: {
  motionKey: string | null;
  routeName: string;
  climberType: ClimberType | null;
  className?: string;
}) {
  const still = useReducedMotion();
  const image = climberType ? routeMotion(motionKey, routeName).images?.[climberType] : undefined;
  return (
    <div className={`relative overflow-hidden rounded-3xl bg-gradient-to-b from-[#a9dfc0] to-[#5cb887] ${className}`}>
      {image ? (
        <motion.div
          className="absolute inset-0"
          initial={still ? false : { scale: 0.3, opacity: 0 }}
          animate={still ? undefined : { scale: [0.3, 1.18, 0.98, 1.06, 1.02], opacity: 1 }}
          transition={{ duration: 2.4, times: [0, 0.25, 0.45, 0.7, 1] }}
        >
          <Image src={image} alt="" fill unoptimized className="object-cover" />
        </motion.div>
      ) : (
        <div className="absolute inset-0 flex items-end justify-center">
          <motion.div
            className="flex h-[88%] items-center"
            initial={still ? false : { y: "110%" }}
            animate={still ? undefined : { y: ["110%", "-8%", "0%", "-10%", "0%", "-6%", "0%"], rotate: [0, -4, 0, 5, 0, -3, 0] }}
            transition={{ duration: 2.8, times: [0, 0.28, 0.42, 0.56, 0.7, 0.84, 1] }}
          >
            <Climber type={climberType} pose="cheer" className="h-full w-auto" />
          </motion.div>
        </div>
      )}
      {!still &&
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
