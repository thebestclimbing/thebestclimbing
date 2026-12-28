import Image from "next/image";
import type { ClimberType } from "@/types/database";

export type ClimberPose = "wave" | "cheer" | "oops";

const SIZES: Record<`${ClimberType}-${ClimberPose}`, [number, number]> = {
  "female-wave": [321, 478],
  "female-cheer": [339, 477],
  "female-oops": [403, 477],
  "male-wave": [253, 476],
  "male-cheer": [303, 477],
  "male-oops": [370, 476],
};

/** 내 캐릭터. 그림을 교체하려면 public/gamification/climber 의 파일만 바꾸면 된다. */
export function Climber({ type, pose = "wave", className = "", alt = "" }: {
  type: ClimberType | null | undefined;
  pose?: ClimberPose;
  className?: string;
  alt?: string;
}) {
  const key = `${type ?? "female"}-${pose}` as const;
  const [width, height] = SIZES[key];
  return (
    <Image
      src={`/gamification/climber/${key}.webp`}
      alt={alt}
      width={width}
      height={height}
      unoptimized
      draggable={false}
      className={`select-none object-contain ${className}`}
    />
  );
}

/** 얼굴만 보이는 동그란 프로필 */
export function ClimberFace({ type, className = "" }: { type: ClimberType; className?: string }) {
  return (
    <span aria-hidden className={`relative inline-block shrink-0 overflow-hidden rounded-full bg-[#cdeedd] ${className}`}>
      <Image
        src={`/gamification/climber/${type}-wave.webp`}
        alt=""
        width={SIZES[`${type}-wave`][0]}
        height={SIZES[`${type}-wave`][1]}
        unoptimized
        className="absolute max-w-none"
        style={type === "female" ? { width: "142%", left: "-20%", top: "4%" } : { width: "122%", left: "-13%", top: "-3%" }}
      />
    </span>
  );
}
