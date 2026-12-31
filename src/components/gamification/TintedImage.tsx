"use client";

import Image, { type ImageProps } from "next/image";
import { useEffect, useRef, useState } from "react";
import COLORS from "@/lib/gamification/climber-colors.json";
import { lookKey, type ClimberLook } from "@/lib/gamification/look";
import { tint } from "@/lib/gamification/tint";

/** 고른 색으로 칠한 기본 캐릭터. 칠하는 동안에는 비워 두고, 칠하지 못하면 원래 그림을 보여준다. */
export function TintedImage({ name, look, maxHeight, className = "", alt, ...props }: Omit<ImageProps, "src"> & {
  name: keyof typeof COLORS;
  look: ClimberLook;
  /** 작게 보일 때는 줄여서 칠한다 */
  maxHeight?: number;
}) {
  const src = `/gamification/climber/${name}.webp`;
  const colors = lookKey(look);
  const latest = useRef(look);
  useEffect(() => { latest.current = look; });
  const [done, setDone] = useState<{ name: string; url: string } | null>(null);

  useEffect(() => {
    let alive = true;
    tint(src, `/gamification/climber/${name}.mask.webp`, COLORS[name], latest.current, { whiteTop: name.startsWith("female"), maxHeight })
      .catch(() => src)
      .then((url) => { if (alive) setDone({ name, url }); });
    return () => { alive = false; };
  }, [src, name, colors, maxHeight]);

  // 색만 바꾸는 동안에는 앞의 그림을 그대로 둔다
  const url = done?.name === name ? done.url : null;
  return <Image {...props} alt={alt} src={url ?? src} unoptimized className={`${className} ${url ? "" : "opacity-0"}`} />;
}
