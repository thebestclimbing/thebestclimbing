import type { ReactNode } from "react";
import { Climber, type ClimberPose } from "@/components/gamification/Climber";
import type { ClimberType } from "@/types/database";

/** 없는 페이지, 오류처럼 화면 전체를 쓰는 안내. 버튼은 children으로 넘긴다. */
export function StatusScreen({ tone = "mint", climber, pose, title, text, children }: {
  tone?: "mint" | "gray";
  climber: ClimberType;
  pose: ClimberPose;
  title: string;
  text: string;
  children: ReactNode;
}) {
  return (
    <div className={`fixed inset-0 z-[60] flex flex-col bg-gradient-to-b md:static md:mx-auto md:my-9 md:max-w-[560px] md:overflow-hidden md:rounded-[24px] ${tone === "mint" ? "from-[#c8ecd7] to-[#eef8f1]" : "from-[#dde5e1] to-[#f2f5f3]"}`}>
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center overflow-y-auto px-6 py-8 text-center">
        <Climber type={climber} pose={pose} className="h-[298px] max-h-[45vh] w-auto" />
        <h1 className="mt-4 font-display text-[28px] leading-9 text-[var(--chalk)]">{title}</h1>
        <p className="mt-3 text-[15px] text-[#4b5a52]">{text}</p>
      </div>
      <div className="rounded-t-3xl bg-white px-5 pb-[calc(22px+var(--safe-area-bottom))] pt-[22px]">{children}</div>
    </div>
  );
}
