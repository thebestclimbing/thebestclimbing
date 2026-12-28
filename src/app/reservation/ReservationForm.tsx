"use client";

import { ChevronDown } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { ConsentNotice, ConsentRow } from "@/components/ConsentRow";
import { bigCount, button, card, field, fieldLabel, Stepper } from "@/components/ui/kit";
import { formatMonthDay } from "@/lib/date";
import { DEPOSIT, MAX_GUESTS, phoneDigits, reservationAt, reservationTimes, won } from "@/lib/reservation";
import { reserve } from "./actions";

const PRIVACY = [
  ["수집 항목", "이름, 입금자명, 전화번호"],
  ["이용 목적", "일일체험 예약 접수, 예약금 입금 확인, 예약 안내 연락"],
  ["동의 거부", "동의하지 않을 수 있지만, 동의하지 않으면 예약을 접수할 수 없어요."],
] as const;

const WEEKDAY_TIMES = reservationTimes("2026-01-05");

export function ReservationForm({ today }: { today: string }) {
  const router = useRouter();
  const [date, setDate] = useState("");
  const [time, setTime] = useState("14:00");
  const [guests, setGuests] = useState(1);
  const [name, setName] = useState("");
  const [depositor, setDepositor] = useState("");
  const [phone, setPhone] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();

  const times = date ? reservationTimes(date) : WEEKDAY_TIMES;
  const closed = date !== "" && times.length === 0;

  function pickDate(next: string) {
    const open = next ? reservationTimes(next) : [];
    setDate(next);
    if (open.length > 0 && !open.includes(time)) setTime(open[open.length - 1]);
    setError("");
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (pending) return;
    const at = reservationAt(date, time);
    const problem = !date ? "예약일을 골라 주세요."
      : closed ? "일요일은 쉬어요. 다른 날을 골라 주세요."
      : !at || at.getTime() <= Date.now() ? "이미 지난 시간이에요. 다른 시간을 골라 주세요."
      : !name.trim() ? "이름을 입력해 주세요."
      : !phoneDigits(phone) ? "전화번호를 확인해 주세요."
      : !agreed ? "개인정보 수집과 이용에 동의해 주세요." : "";
    setError(problem);
    if (problem) return;
    start(async () => {
      const result = await reserve({ date, time, guests, name, depositor, phone, agreed })
        .catch(() => ({ ok: false as const, error: "연결이 불안정해요. 다시 해주세요." }));
      if (!result.ok) return setError(result.error);
      // 이름과 전화번호는 주소에 남기지 않는다
      router.replace(`/reservation/done?${new URLSearchParams({ date, time, guests: String(guests) })}`);
    });
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4 md:gap-3.5 md:rounded-[24px] md:bg-white md:p-[22px] md:shadow-[0_6px_20px_rgba(23,60,38,.07)]">
      <section className={`${card} p-[18px] md:hidden`}>
        <h2 className="text-[18px] font-semibold text-[var(--chalk)]">일일체험 20,000원</h2>
        <p className="mt-2.5 text-[13px] text-[var(--chalk-muted)]">암벽화를 가져오면 15,000원</p>
        <Link href="/reservation/guide" className="mt-2 block py-2 text-center text-[15px] font-semibold text-[var(--primary)]">이용 안내와 요금표 보기</Link>
      </section>

      <div className="grid grid-cols-2 gap-x-2.5 gap-y-4 lg:grid-cols-3">
        <label className="block min-w-0">
          <span className={fieldLabel}>예약일</span>
          <span className={`${field} relative flex items-center focus-within:border-[var(--primary)] ${date ? "" : "text-[#8b9891]!"}`}>
            {date ? formatMonthDay(date) : "날짜 고르기"}
            <input type="date" min={today} value={date} onClick={(e) => e.currentTarget.showPicker?.()} onChange={(e) => pickDate(e.target.value)} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" />
          </span>
        </label>
        <label className="block min-w-0">
          <span className={fieldLabel}>시간</span>
          <span className="relative block">
            <select value={closed ? "" : time} disabled={closed} onChange={(e) => setTime(e.target.value)} className={`${field} cursor-pointer appearance-none pr-10`}>
              {closed ? <option value="">휴무</option> : times.map((t) => <option key={t}>{t}</option>)}
            </select>
            <ChevronDown className="pointer-events-none absolute right-4 top-1/2 h-5 w-5 -translate-y-1/2 text-[#4b5a52]" aria-hidden />
          </span>
        </label>
        <div className="col-span-2 lg:col-span-1"><Stepper label="인원수" value={guests} onChange={setGuests} min={1} max={MAX_GUESTS} /></div>
      </div>
      {closed && <p role="status" className="-mt-2 text-[13px] text-[#d63b40]">일요일은 쉬어요. 다른 날을 골라 주세요.</p>}

      <div className="grid grid-cols-2 gap-2.5">
        <label className="block min-w-0"><span className={fieldLabel}>이름</span><input value={name} onChange={(e) => setName(e.target.value)} maxLength={30} autoComplete="name" placeholder="홍길동" className={field} /></label>
        <label className="block min-w-0"><span className={fieldLabel}>입금자명</span><input value={depositor} onChange={(e) => setDepositor(e.target.value)} maxLength={30} placeholder="이름과 같음" className={field} /></label>
      </div>
      <label className="block"><span className={fieldLabel}>전화번호</span><input type="tel" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} maxLength={16} autoComplete="tel" placeholder="010-0000-0000" className={field} /></label>

      <div className="flex h-[59px] items-center justify-between rounded-[24px] bg-white px-[18px] text-[14px] text-[var(--chalk)] shadow-[0_6px_20px_rgba(23,60,38,.07)] md:h-auto md:rounded-none md:px-0 md:shadow-none">
        <span>예약금 (1인 {won(DEPOSIT)})</span><span className={bigCount} aria-live="polite">{won(DEPOSIT * guests)}</span>
      </div>
      <ConsentRow label="(필수) 예약을 위한 개인정보 수집과 이용" title="개인정보 수집과 이용" checked={agreed} onChange={setAgreed}>
        <ConsentNotice rows={PRIVACY} />
      </ConsentRow>
      {error && <p role="alert" className="text-[13px] text-[#d63b40]">{error}</p>}
      <button type="submit" disabled={pending} className={button.primary}>{pending ? "접수 중..." : "예약 접수"}</button>
    </form>
  );
}
