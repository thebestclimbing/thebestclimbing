import Link from "next/link";
import { InfoRows } from "@/components/InfoRows";
import { card } from "@/components/ui/kit";
import { getTodayISOKST } from "@/lib/date";
import { HOURS } from "@/lib/reservation";
import { ReservationForm } from "./ReservationForm";

export const dynamic = "force-dynamic";

const heading = "text-[18px] font-semibold text-[var(--chalk)]";

export default function ReservationPage() {
  return (
    <div className="mx-auto max-w-[1080px] pb-6 md:py-9">
      <h1 className="mb-5 hidden font-display text-[27px] text-[var(--chalk)] md:block">일일체험 예약</h1>
      <div className="md:grid md:grid-cols-2 md:items-start md:gap-x-[30px]">
        <ReservationForm today={getTodayISOKST()} />
        <section className={`${card} hidden p-[22px] md:block`}>
          <h2 className={`${heading} mb-2`}>이용 시간</h2>
          <InfoRows rows={HOURS} />
          <h2 className={`${heading} mb-2 mt-4`}>요금</h2>
          <InfoRows rows={[["일일체험", "20,000원"], ["정기 1개월 현금", "100,000원"]]} />
          <Link href="/reservation/guide" className="mt-2 inline-block py-1 text-[14px] font-semibold text-[var(--primary)]">이용 안내와 요금표 보기</Link>
        </section>
      </div>
    </div>
  );
}
