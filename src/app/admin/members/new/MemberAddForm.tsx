"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { button, card, ErrorText, field, fieldLabel, smallButton } from "@/components/ui/kit";
import { getTodayISOKST } from "@/lib/date";
import { addMember } from "../actions";

function getEndDateFromStartPlusMonths(startIso: string, months: number): string {
  const d = new Date(startIso + "T12:00:00");
  d.setMonth(d.getMonth() + months);
  d.setDate(d.getDate() - 1);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function getPhoneTail4(phoneNumber: string): string {
  const digits = phoneNumber.replace(/\D/g, "");
  return digits.slice(-4);
}

export default function MemberAddForm() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [membershipStart, setMembershipStart] = useState("");
  const [membershipEnd, setMembershipEnd] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    const tail4 = getPhoneTail4(phone);
    if (tail4.length !== 4) {
      setError("전화번호 뒤 4자리를 입력해 주세요.");
      setLoading(false);
      return;
    }
    const result = await addMember({
      name: name.trim(),
      email: email.trim(),
      phone: phone.trim(),
      phone_tail4: tail4,
      membership_start: membershipStart.trim(),
      membership_end: membershipEnd.trim(),
    });
    setLoading(false);
    if (result.ok) {
      // 이어서 refresh()를 부르면 이동이 취소될 수 있다. 옮겨 간 화면은 새로 불러온다.
      router.push("/admin/members");
    } else {
      setError(result.error);
    }
  }

  function quick(months: number) {
    const start = getTodayISOKST();
    setMembershipStart(start);
    setMembershipEnd(getEndDateFromStartPlusMonths(start, months));
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <div className="grid gap-4 md:grid-cols-2 md:gap-2.5">
        <label className="block min-w-0"><span className={fieldLabel}>이름</span><input value={name} onChange={(e) => setName(e.target.value)} required className={field} /></label>
        <label className="block min-w-0"><span className={fieldLabel}>전화번호</span><input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="01012345678" required className={field} /></label>
      </div>
      <label className="block"><span className={fieldLabel}>이메일 (선택)</span><input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className={field} /></label>
      <section className={`${card} p-[18px] md:p-[22px]`}>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-[18px] font-semibold text-[var(--chalk)]">회원권 기간 (선택)</h2>
          <div className="flex gap-2">{[1, 3].map((m) => <button key={m} type="button" onClick={() => quick(m)} className={smallButton.soft}>오늘부터 {m}개월</button>)}</div>
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          <label className="block min-w-0"><span className={fieldLabel}>시작일</span><input type="date" value={membershipStart} onChange={(e) => setMembershipStart(e.target.value)} className={field} /></label>
          <label className="block min-w-0"><span className={fieldLabel}>종료일</span><input type="date" value={membershipEnd} onChange={(e) => setMembershipEnd(e.target.value)} className={field} /></label>
        </div>
      </section>
      <ErrorText>{error}</ErrorText>
      <button type="submit" disabled={loading} className={button.primary}>{loading ? "등록 중..." : "등록하기"}</button>
      <Link href="/admin/members" className={button.ghost}>목록으로</Link>
    </form>
  );
}
