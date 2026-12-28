"use client";

import { useEffect, useState, type CSSProperties } from "react";
import Image from "next/image";
import { useReducedMotion } from "framer-motion";
import { STAGE, type SceneArt } from "@/lib/gamification/scenes";
import type { ClimberType } from "@/types/database";

const FRAME_MS = 420;
const percent = (value: number, total: number) => `${(value / total) * 100}%`;

/**
 * 배경 위에서 캐릭터가 동작하는 장면. 부모 크기에 맞춰 채우고 캐릭터가 잘리지 않게 위치를 잡는다.
 * 부모는 크기가 정해진 relative + overflow-hidden 이어야 한다.
 */
export function SceneStage({ name, scene, climberType }: { name: string; scene: SceneArt; climberType: ClimberType | null }) {
  const still = useReducedMotion();
  const [ready, setReady] = useState(false);
  const [tick, setTick] = useState(0);
  const { frames, cell, width, x, y, reverse, hideBelow } = scene;
  // 동작이 둘뿐이면 한 번 더 되풀이한다
  const last = frames === 2 ? 3 : frames - 1;

  useEffect(() => {
    if (still || !ready || tick >= last) return;
    const timer = setTimeout(() => setTick(tick + 1), FRAME_MS);
    return () => clearTimeout(timer);
  }, [still, ready, tick, last]);

  const step = (still ? last : tick) % frames;
  const frame = reverse ? frames - 1 - step : step;
  const height = (width * cell[1]) / cell[0];
  const background = `/gamification/scenes/${name}-bg.webp`;
  const visible = hideBelow ?? STAGE.height;

  // 폭: 부모를 채우되, 납작한 칸에서는 캐릭터가 다 보일 만큼만 키운다
  const stage = {
    "--w": `min(max(100cqw, ${(100 * STAGE.width) / STAGE.height}cqh), ${(100 * STAGE.width) / (height * 1.12)}cqh)`,
    "--h": `calc(var(--w) * ${STAGE.height / STAGE.width})`,
    width: "var(--w)",
    height: "var(--h)",
    left: "calc(50cqw - var(--w) / 2)",
    top: `clamp(100cqh - var(--h), 50cqh - var(--h) * ${(y - height / 2) / STAGE.height}, 0px)`,
  } as CSSProperties;

  return (
    <div className="absolute inset-0 overflow-hidden [container-type:size]" aria-hidden>
      <Image src={background} alt="" fill unoptimized className="scale-110 object-cover blur-lg" />
      <div className="absolute" style={stage}>
        <Image src={background} alt="" fill unoptimized className="object-cover" />
        <div className="absolute inset-x-0 top-0 overflow-hidden" style={{ height: percent(visible, STAGE.height) }}>
          <div
            className="absolute overflow-hidden"
            style={{ width: percent(width, STAGE.width), left: percent(x - width / 2, STAGE.width), height: percent(height, visible), top: percent(y - height, visible) }}
          >
            <Image
              src={`/gamification/scenes/${name}-${climberType === "male" ? "m" : "f"}.webp`}
              alt=""
              width={cell[0] * frames}
              height={cell[1]}
              unoptimized
              onLoad={() => setReady(true)}
              className="absolute top-0 h-full max-w-none"
              style={{ width: `${frames * 100}%`, left: `${-frame * 100}%` }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
