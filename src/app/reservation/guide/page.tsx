import { InfoRows } from "@/components/InfoRows";
import { card } from "@/components/ui/kit";
import { HOURS } from "@/lib/reservation";

const heading = "text-[18px] font-semibold text-[var(--chalk)]";
const PRICES = [["일반 현금", "100,000", "270,000"], ["일반 카드", "110,000", "300,000"], ["학생 현금", "80,000", "240,000"]];

export default function ReservationGuidePage() {
  return (
    <div className="mx-auto flex max-w-[640px] flex-col gap-4 pb-6 md:py-9">
      <h1 className="hidden font-display text-[27px] text-[var(--chalk)] md:block">이용 안내</h1>
      <section className={`${card} p-[18px]`}><h2 className={`${heading} mb-2`}>이용 시간</h2><InfoRows rows={HOURS} /></section>
      <section className={`${card} p-[18px]`}>
        <h2 className={heading}>정기 회원 요금</h2>
        <div className="mt-3 overflow-hidden rounded-[16px] border border-[#d9e0dc]">
          <table className="w-full table-fixed text-left text-[13px] text-[var(--chalk)]">
            <thead className="bg-[var(--primary-muted)]"><tr>{["구분", "1개월", "3개월"].map((h) => <th key={h} scope="col" className="h-[39px] px-3.5 font-semibold">{h}</th>)}</tr></thead>
            <tbody>
              {PRICES.map(([label, one, three]) => <tr key={label}><th scope="row" className="h-[39px] px-3.5 font-semibold">{label}</th><td className="px-3.5">{one}</td><td className="px-3.5">{three}</td></tr>)}
            </tbody>
          </table>
        </div>
        <p className="mt-3.5 text-[13px] text-[var(--chalk-muted)]">신규 회원 강습비 50,000원 별도</p>
      </section>
      <section className={`${card} p-[18px]`}><h2 className={heading}>암벽화 대여</h2><p className="mt-3 text-[15px] text-[var(--chalk)]">한 달 20,000원</p></section>
    </div>
  );
}
