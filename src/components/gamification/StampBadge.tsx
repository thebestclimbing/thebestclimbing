import Image from "next/image";
import { stampArt } from "@/lib/gamification/art";
import { gradeRank } from "@/lib/gamification/evaluate";

/** 물결 모양 테두리 (꼭짓점 16개) */
const SCALLOP = (() => {
  const points: string[] = [];
  for (let i = 0; i < 96; i++) {
    const angle = (i / 96) * Math.PI * 2;
    const r = 46 + 3 * Math.cos(angle * 16);
    points.push(`${(50 + r * Math.cos(angle)).toFixed(2)},${(50 + r * Math.sin(angle)).toFixed(2)}`);
  }
  return points.join(" ");
})();

function palette(grade: string): { ring: string; face: string; tint: string } {
  const rank = gradeRank(grade);
  if (rank >= gradeRank("12a")) return { ring: "#8b5cf6", face: "#f1ebff", tint: "sepia(1) saturate(2.6) hue-rotate(215deg)" };
  if (rank >= gradeRank("11a")) return { ring: "#f0653e", face: "#ffece5", tint: "sepia(1) saturate(3) hue-rotate(330deg)" };
  if (rank >= gradeRank("10c")) return { ring: "#f5b301", face: "#fff3cf", tint: "sepia(1) saturate(2.6) hue-rotate(5deg)" };
  return { ring: "#2fae6d", face: "#dff5e8", tint: "sepia(1) saturate(2.2) hue-rotate(95deg)" };
}

export function StampBadge({ name, grade, stampKey, count = 0, pending = false, className = "w-20" }: {
  name: string;
  grade: string;
  stampKey?: string | null;
  /** 완등 횟수. 0이면 아직 못 깬 코스 */
  count?: number;
  /** 모든 완등이 아직 인증 대기 중인지 */
  pending?: boolean;
  className?: string;
}) {
  const done = count > 0;
  const art = stampArt(stampKey, name);
  const color = palette(grade);
  const label = `${name} ${done ? `완등 ${count}번${pending ? " (인증 대기 중)" : ""}` : "아직 완등 전"}`;
  return (
    <span role="img" aria-label={label} className={`@container relative inline-block aspect-square shrink-0 ${className}`}>
      <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full" aria-hidden>
        <polygon
          points={SCALLOP}
          fill={done ? color.ring : "#fff"}
          stroke={done ? "none" : "#cfd6d2"}
          strokeWidth={done ? 0 : 1}
          strokeDasharray={done ? undefined : "2 2"}
        />
        <circle cx="50" cy="50" r="39" fill={done ? color.face : "#f1f3f2"} stroke={done ? "#fff" : "none"} strokeWidth="2" />
      </svg>
      {art ? (
        <Image
          src={art.src}
          alt=""
          width={120}
          height={120}
          unoptimized
          className="absolute left-1/2 top-1/2 w-[60%] -translate-x-1/2 -translate-y-1/2"
          style={{ filter: done ? (art.color ? undefined : color.tint) : art.color ? "grayscale(1) opacity(.5)" : undefined }}
        />
      ) : (
        <span
          className="absolute inset-0 flex items-center justify-center text-[24cqw] font-bold"
          style={{ color: done ? color.ring : "#a9b2ad" }}
          aria-hidden
        >
          {name.trim().slice(0, 2)}
        </span>
      )}
      {done && (
        <span
          aria-hidden
          className={`absolute bottom-0 right-[-4%] flex h-[42%] w-[42%] -rotate-12 items-center justify-center rounded-full border-[length:2cqw] border-white font-display text-[16cqw] text-white ${pending ? "bg-[#94a39b]" : "bg-[#e5383b]"}`}
        >
          {pending ? "대기" : "완등"}
        </span>
      )}
      {count > 1 && (
        <span
          aria-hidden
          className="absolute right-[-4%] top-[-2%] flex h-[30%] min-w-[30%] items-center justify-center rounded-full border-[length:2cqw] border-white bg-[#e5484d] px-[6%] text-[17cqw] font-bold leading-none text-white"
        >
          {count}
        </span>
      )}
    </span>
  );
}

/** 목록에서 코스 이름 옆에 두는 작은 그림 */
export function StampIcon({ name, stampKey, className = "h-12 w-12" }: { name: string; stampKey: string | null; className?: string }) {
  const art = stampArt(stampKey, name);
  return (
    <span aria-hidden className={`flex shrink-0 items-center justify-center rounded-[14px] bg-[var(--primary-muted)] ${className}`}>
      {art
        ? <Image src={art.src} alt="" width={80} height={80} unoptimized className="h-[80%] w-[80%] object-contain" />
        : <span className="text-[13px] font-bold text-[var(--primary)]">{name.trim().slice(0, 2)}</span>}
    </span>
  );
}
