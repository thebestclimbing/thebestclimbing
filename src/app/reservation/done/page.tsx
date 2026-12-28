import Link from "next/link";
import { redirect } from "next/navigation";
import { Climber } from "@/components/gamification/Climber";
import { InfoRows } from "@/components/InfoRows";
import { button, card } from "@/components/ui/kit";
import { formatMonthDay } from "@/lib/date";
import { ACCOUNT, DEPOSIT, MAX_GUESTS, reservationAt, won } from "@/lib/reservation";
import { CopyAccountButton } from "./CopyAccountButton";

export default async function ReservationDonePage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const { date = "", time = "", guests } = await searchParams;
  const count = Number(guests);
  if (!reservationAt(date, time) || !Number.isInteger(count) || count < 1 || count > MAX_GUESTS) redirect("/reservation");

  return (
    <div className="mx-auto max-w-[840px] pb-6 pt-[calc(20px+var(--safe-area-top))] md:grid md:grid-cols-[1fr_440px] md:items-start md:gap-x-10 md:py-9">
      <div className="text-center">
        <Climber type="female" pose="cheer" className="mx-auto h-[190px] w-auto md:h-[300px]" />
        <h1 className="mt-12 font-display text-[25px] leading-8 text-[var(--chalk)] md:mt-3 md:text-[36px] md:leading-[1.3]">예약을 접수했어요</h1>
        <p className="mt-3 text-[15px] text-[#4b5a52]">예약금을 입금하면 확정됩니다</p>
      </div>
      <div className="mt-4 flex flex-col gap-4 md:mt-0">
        <section className={`${card} p-[18px]`}>
          <InfoRows rows={[["날짜", `${formatMonthDay(date)} ${time}`], ["인원", `${count}명`], ["예약금", won(DEPOSIT * count)]]} />
          <div className="border-t border-[#e3e9e5] pb-5 pt-3.5">
            <p className="text-[15px] font-semibold text-[var(--chalk)]">입금 계좌</p>
            <p className="mt-1 text-[13px] text-[var(--chalk-muted)]">{ACCOUNT.bank} {ACCOUNT.number} {ACCOUNT.holder}</p>
          </div>
          <CopyAccountButton />
        </section>
        <Link href="/" className={button.primary}>확인</Link>
      </div>
    </div>
  );
}
