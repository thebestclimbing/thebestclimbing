import Image from "next/image";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { AdminMenu } from "@/components/AdminMenu";
import { Climber, ClimberFace } from "@/components/gamification/Climber";
import { ChallengeBadge } from "@/components/gamification/ChallengeBadge";
import type { HomeSummary } from "@/lib/gamification/types";
import { newLogHref } from "@/lib/new-log-href";

const BUTTON = "flex h-[54px] items-center justify-center rounded-2xl text-[15px] font-semibold transition active:scale-[.98]";
export const primaryButton = `${BUTTON} bg-[var(--primary)] text-white hover:bg-[var(--primary-hover)]`;
export const softButton = `${BUTTON} bg-[var(--primary-muted)] text-[var(--primary)] hover:brightness-95`;

export type HomeMe = { status: "loading" | "guest" | "error" } | { status: "member"; summary: HomeSummary };

function greeting(me: HomeMe): [string, string, string] {
  if (me.status === "loading") return ["", "", ""];
  if (me.status !== "member") return ["반가워요!", "오늘도 같이", "올라볼까요?"];
  if (me.summary.firstRoutes) return ["첫 완등에", "도전해", "볼까요?"];
  const { name, suggestion } = me.summary;
  return suggestion ? [`${name}님,`, `오늘은 ${suggestion.name}에`, "붙어볼까요?"] : [`${name}님,`, "모든 코스를", "완등했어요!"];
}

/** 홈 상단: 암벽 배경 위에 인사말, 대표 칭호, 내 캐릭터 */
export function HomeHero({ me }: { me: HomeMe }) {
  const summary = me.status === "member" ? me.summary : null;
  const [first, second, third] = greeting(me);
  const started = summary != null && !summary.firstRoutes;
  const guest = me.status === "guest";

  return (
    <section aria-label="내 클라이머" className="relative h-[412px] overflow-hidden bg-[#9ed9ae] md:h-[430px]">
      <Image src="/gamification/wall.webp" alt="" fill priority unoptimized sizes="100vw" className="object-cover object-[28%_0] md:object-[50%_75.6%] md:max-xl:origin-[70%_80%] md:max-xl:scale-[1.6]" />
      <div className="relative mx-auto h-full max-w-[1160px] px-5">
        <div className="flex h-20 items-center justify-between md:hidden">
          <Link href="/" className="font-display text-[20px] text-[#17251d]">BestClimb</Link>
          {guest ? (
            <Link href="/login" className="rounded-full bg-white px-4 py-2 text-[13px] font-semibold text-[var(--primary)]">로그인</Link>
          ) : (
            <div className="flex items-center gap-3">
              <AdminMenu align="right" className="rounded-full bg-white py-2 pl-4 pr-3 text-[13px] font-semibold text-[var(--primary)]" />
              <Link href="/member" aria-label="마이" className="rounded-full border-[3px] border-white">
                <ClimberFace type={summary?.climberType ?? "female"} look={summary?.look} className="block h-9 w-9" />
              </Link>
            </div>
          )}
        </div>

        <h1 className="relative z-10 mt-5 max-w-[60%] break-keep font-display text-[26px] leading-[36px] text-[#17251d] md:mt-0 md:max-w-[560px] md:pt-[50px] md:text-[46px] md:leading-[53px]">
          <span className="md:hidden">{first}<br />{second}<br />{third}</span>
          <span className="hidden md:inline">{first} {second.split(" ")[0]}<br />{second.split(" ").slice(1).join(" ")} {third}</span>
        </h1>
        {started && summary.rank && <p className="mt-6 hidden text-[18px] font-medium text-[#4d6b58] md:block">{summary.rank.hint}</p>}

        {started && (
          <Link
            href="/member/title"
            className="absolute bottom-[53px] left-[14px] z-10 flex items-center md:static md:mt-4 md:w-fit"
          >
            {summary.titleBadgeKey || summary.title ? (
              <ChallengeBadge badgeKey={summary.titleBadgeKey} title={summary.title ?? ""} className="relative z-10 w-[66px] md:w-[76px]" />
            ) : (
              <span className="relative z-10 ml-1.5"><ClimberFace type={summary.climberType ?? "female"} look={summary.look} className="block h-14 w-14 border-[3px] border-[#f5b938]" /></span>
            )}
            <span className="-ml-9 mt-4 flex items-center gap-2 rounded-2xl border-2 border-[#f5b938] bg-[#0d5c35] py-1.5 pl-12 pr-3 text-white shadow-md md:-ml-10 md:py-2 md:pl-[52px]">
              <span>
                <span className="block text-[11px] leading-4 text-[#ffe08a] md:text-[12px]">지금 칭호</span>
                <span className="block font-display text-[16px] leading-5 md:text-[19px] md:leading-6">{summary.title ?? "칭호 달기"}</span>
              </span>
              <ChevronRight className="h-5 w-5 text-[#ffe08a]" aria-hidden />
            </span>
          </Link>
        )}

        {me.status !== "loading" && (
          <div className={`mt-4 hidden gap-3 md:flex ${started ? "" : "md:mt-10"}`}>
            <Link href={summary ? "/attendance?me=1" : "/attendance"} className={`${BUTTON} w-[150px] bg-white text-[var(--primary)]`}>출석하기</Link>
            {guest ? (
              <Link href="/login" className={`${primaryButton} w-[150px]`}>로그인</Link>
            ) : (
              <Link href={newLogHref()} className={`${primaryButton} w-[150px]`}>기록하기</Link>
            )}
          </div>
        )}

        {me.status !== "loading" && (
          <Climber
            type={summary?.climberType}
            look={summary?.look}
            pose="wave"
            className="absolute bottom-[29px] right-[10px] h-[257px] w-auto md:bottom-[14px] md:left-[calc(50%+40px)] md:right-auto md:h-[372px]"
          />
        )}
      </div>
    </section>
  );
}
