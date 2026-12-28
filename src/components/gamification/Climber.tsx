import Image from "next/image";
import type { ClimberType } from "@/types/database";

export type ClimberPose = "wave" | "cheer" | "oops";

const SIZES: Record<`${ClimberType}-${ClimberPose}`, [number, number]> = {
  "female-wave": [201, 299],
  "female-cheer": [191, 268],
  "female-oops": [200, 299],
  "male-wave": [158, 298],
  "male-cheer": [167, 262],
  "male-oops": [224, 288],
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
        style={type === "female" ? { width: "150%", left: "-22%", top: "2%" } : { width: "150%", left: "-28%", top: "-14%" }}
      />
    </span>
  );
}
