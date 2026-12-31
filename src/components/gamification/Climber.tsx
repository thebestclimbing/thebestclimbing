import Image from "next/image";
import { lookKey, type ClimberLook } from "@/lib/gamification/look";
import type { ClimberType } from "@/types/database";
import { TintedImage } from "./TintedImage";

export type ClimberPose = "wave" | "cheer" | "oops";

const SIZES: Record<`${ClimberType}-${ClimberPose}`, [number, number]> = {
  "female-wave": [321, 478],
  "female-cheer": [339, 477],
  "female-oops": [403, 477],
  "male-wave": [253, 476],
  "male-cheer": [303, 477],
  "male-oops": [370, 476],
};

/**
 * 내 캐릭터. 그림은 public/gamification/climber 에 있다.
 * 같은 이름의 .mask.webp 는 색을 바꿀 부위 표시라서, 그림을 교체하면 함께 다시 만들어야 한다.
 */
export function Climber({ type, look, pose = "wave", className = "", alt = "" }: {
  type: ClimberType | null | undefined;
  /** 회원이 고른 색 */
  look?: ClimberLook | null;
  pose?: ClimberPose;
  className?: string;
  alt?: string;
}) {
  const key = `${type ?? "female"}-${pose}` as const;
  const [width, height] = SIZES[key];
  const image = { alt, width, height, draggable: false, className: `select-none object-contain ${className}` };
  if (look && lookKey(look)) return <TintedImage name={key} look={look} {...image} />;
  return <Image {...image} alt={alt} src={`/gamification/climber/${key}.webp`} unoptimized />;
}

/** 얼굴만 보이는 동그란 프로필 */
export function ClimberFace({ type, look, className = "" }: { type: ClimberType; look?: ClimberLook | null; className?: string }) {
  const image = {
    alt: "",
    width: SIZES[`${type}-wave`][0],
    height: SIZES[`${type}-wave`][1],
    className: "absolute max-w-none",
    style: type === "female" ? { width: "142%", left: "-20%", top: "4%" } : { width: "122%", left: "-13%", top: "-3%" },
  };
  return (
    <span aria-hidden className={`relative inline-block shrink-0 overflow-hidden rounded-full bg-[#cdeedd] ${className}`}>
      {look && lookKey(look)
        ? <TintedImage name={`${type}-wave`} look={look} maxHeight={320} {...image} />
        : <Image {...image} alt="" src={`/gamification/climber/${type}-wave.webp`} unoptimized />}
    </span>
  );
}
