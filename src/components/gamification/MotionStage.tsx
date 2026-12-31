"use client";

import { useEffect, useRef } from "react";
import { useReducedMotion } from "framer-motion";
import { lookKey, type ClimberLook } from "@/lib/gamification/look";
import type { SceneSizes } from "@/lib/gamification/motion/player";
import type { BaseColors } from "@/lib/gamification/tint";
import type { ClimberType } from "@/types/database";

const STAGE = { width: 390, height: 616 };
const ROOT = "/gamification/motions";
/** 그림이 늦게 와도 이만큼만 기다린다 */
const LOAD_LIMIT_MS = 4000;

const settle = (src: string) => {
  const image = new Image();
  image.src = src;
  return image.decode().catch(() => {});
};

/**
 * 코스 전용 완등 장면. 부모(크기가 정해진 relative + overflow-hidden)를 채운다.
 * 움직임 자료와 재생기는 장면이 뜰 때만 받는다.
 */
export function MotionStage({ name, climberType, look }: { name: string; climberType: ClimberType | null; look?: ClimberLook | null }) {
  const still = useReducedMotion();
  const box = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const gender = climberType === "male" ? "m" : "f";
  const colors = lookKey(look);
  const latest = useRef(look);
  useEffect(() => { latest.current = look; });

  useEffect(() => {
    const outer = box.current!;
    const root = stage.current!;
    let frame = 0;
    let alive = true;
    let observer: ResizeObserver | undefined;

    (async () => {
      const [{ MOTION_DATA }, { createScene }, sizes, bases, { tint }] = await Promise.all([
        import("@/lib/gamification/motion/data"),
        import("@/lib/gamification/motion/player"),
        import("@/lib/gamification/motion/sizes.json"),
        import("@/lib/gamification/motion/base-colors.json"),
        import("@/lib/gamification/tint"),
      ]);
      if (!alive) return;
      const motion = MOTION_DATA[name];
      const size = (sizes.default as Record<string, SceneSizes>)[name];
      const propSizes = sizes.default.props;
      // 온몸을 가리는 옷을 입은 장면에는 칠할 부위가 없다
      const base = (bases.default as Record<string, Record<string, BaseColors>>)[name] ?? {};
      const prop = (id: string) => `${ROOT}/props/${id}.webp`;
      const count = Object.keys(size).filter((k) => k.endsWith(`-${gender}`)).length;

      const frames = await Promise.all(Array.from({ length: count }, async (_, i) => {
        const id = `${i + 1}-${gender}`;
        const src = `${ROOT}/${name}/${id}.webp`;
        if (!colors) return src;
        return tint(src, `${ROOT}/${name}/${id}.mask.webp`, base[id] ?? {}, latest.current ?? {}, { whiteTop: gender === "f" }).catch(() => src);
      }));
      const urls = { bg: `${ROOT}/${name}/bg.webp`, bg2: `${ROOT}/${name}/bg2.webp`, frames, prop };
      const needed = [urls.bg, ...(motion.bg2 ? [urls.bg2] : []), ...frames, ...(motion.pr ?? []).flatMap((p) => (p.i ? [prop(p.i)] : []))];
      await Promise.race([Promise.all(needed.map(settle)), new Promise((resolve) => setTimeout(resolve, LOAD_LIMIT_MS))]);
      if (!alive) return;

      const draw = createScene(root, motion, urls, size, propSizes, gender);
      const [top, bottom] = size.focus as [number, number];
      const fit = () => {
        const w = outer.clientWidth;
        const h = outer.clientHeight;
        // 빈틈없이 채우되, 납작한 칸에서는 움직임이 잘리지 않을 만큼만 키운다
        const scale = Math.min(Math.max(w / STAGE.width, h / STAGE.height), h / (bottom - top));
        const y = Math.min(0, Math.max(h - STAGE.height * scale, h / 2 - ((top + bottom) / 2) * scale));
        root.style.transform = `translate(${(w - STAGE.width * scale) / 2}px,${y}px) scale(${scale})`;
      };
      observer = new ResizeObserver(fit);
      observer.observe(outer);
      fit();
      if (still) {
        draw(motion.T + 0.6);
      } else {
        let start: number | undefined;
        const loop = (now: number) => {
          start ??= now;
          draw((now - start) / 1000);
          frame = requestAnimationFrame(loop);
        };
        frame = requestAnimationFrame(loop);
      }
      outer.style.setProperty("--backdrop", `url(${urls.bg})`);
      root.style.opacity = "1";
    })().catch((e) => console.error("[motion]", e));

    return () => {
      alive = false;
      cancelAnimationFrame(frame);
      observer?.disconnect();
    };
  }, [name, gender, colors, still]);

  return (
    <div ref={box} aria-hidden className="absolute inset-0 overflow-hidden">
      <div className="absolute -inset-6 bg-[image:var(--backdrop)] bg-cover bg-center blur-lg" />
      <div ref={stage} className="absolute left-0 top-0 origin-top-left overflow-hidden opacity-0 transition-opacity duration-200" style={STAGE} />
    </div>
  );
}
