import { Climber } from "@/components/gamification/Climber";
import { ClimberBanner } from "@/components/gamification/ClimberBanner";
import { safeNext } from "@/lib/member-auth";
import { LoginForm } from "./LoginForm";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string | string[] }> }) {
  const { next } = await searchParams;
  return (
    <div className="mx-auto max-w-[1080px] pb-6 pt-[calc(46px+var(--safe-area-top))] md:grid md:grid-cols-2 md:items-center md:gap-x-[50px] md:py-9">
      <p className="mb-6 text-center font-display text-[42px] leading-[42px] text-[var(--chalk)] md:hidden">BestClimb</p>
      <ClimberBanner className="mb-4 h-[210px] md:mb-0 md:h-[340px] lg:h-[460px]">
        <Climber type="female" pose="cheer" className="absolute bottom-[5.5%] left-[31%] h-[61%] w-auto -translate-x-1/2" />
        <Climber type="male" pose="cheer" className="absolute bottom-[5.5%] left-[69%] h-[60%] w-auto -translate-x-1/2" />
      </ClimberBanner>
      <LoginForm next={safeNext(typeof next === "string" ? next : null)} />
    </div>
  );
}
