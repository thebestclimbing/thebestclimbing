import Image from "next/image";
import type { ReactNode } from "react";

/** 암벽 배경 위에 캐릭터를 세우는 둥근 그림 */
export function ClimberBanner({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <div className={`relative overflow-hidden rounded-[20px] bg-[#9ed9ae] ${className}`}>
      <Image src="/gamification/wall.webp" alt="" fill priority unoptimized sizes="(min-width: 768px) 515px, 100vw" className="object-cover object-[60%_70%]" />
      {children}
    </div>
  );
}
