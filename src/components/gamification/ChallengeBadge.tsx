import Image from "next/image";
import { badgeArt } from "@/lib/gamification/art";

/** 챌린지 배지. 못 받은 배지는 회색으로 보여준다. */
export function ChallengeBadge({ badgeKey, title, achieved = true, className = "w-20" }: {
  badgeKey: string | null;
  title: string;
  achieved?: boolean;
  className?: string;
}) {
  const art = badgeArt(badgeKey);
  if (!art) {
    return (
      <span
        role="img"
        aria-label={title}
        className={`@container inline-flex aspect-[132/150] shrink-0 items-center justify-center ${className}`}
      >
        <span
          className={`flex aspect-square w-[88%] items-center justify-center rounded-full border-[length:5cqw] text-[26cqw] font-bold ${achieved ? "border-[#e0a100] bg-[#fff3cf] text-[#9a6b00]" : "border-dashed border-[#cfd6d2] bg-[#f3f5f4] text-[#a9b2ad]"}`}
          aria-hidden
        >
          {title.trim().slice(0, 1)}
        </span>
      </span>
    );
  }
  const filter = achieved ? (art.color ? undefined : "sepia(1) saturate(2.4) hue-rotate(-8deg)") : art.color ? "grayscale(1) opacity(.45)" : undefined;
  return <Image src={art.src} alt={title} width={198} height={225} unoptimized className={`shrink-0 object-contain ${className}`} style={{ filter }} />;
}
