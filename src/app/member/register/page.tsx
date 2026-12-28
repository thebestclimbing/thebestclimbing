"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ConsentNotice, ConsentRow } from "@/components/ConsentRow";
import { ClimberPicker } from "@/components/gamification/ClimberPicker";
import { button, card, field, fieldLabel } from "@/components/ui/kit";
import { isEmailOrEmpty, loginEmail, loginPassword } from "@/lib/member-auth";
import { phoneDigits } from "@/lib/reservation";
import { createClient } from "@/lib/supabase/client";

/** 기존 예약 화면의 "이용약관" 창에 있던 내용 */
const TERMS = [
  ["이용시간", "주중(월~금): 오전 11시 ~ 오후 10시\n토요일: 오전 11시 ~ 오후 6시\n일요일 및 법정공휴일: 휴무"],
  ["이용요금", "월 정기회원: 10만원 (카드 및 현금영수증 11만원)\n일일체험: 2만원 (암벽화 지참 시 1만5천원)\n암벽화 대여: 월 2만원 (1개월만 가능)\n신규회원 강습비: 5만원 별도 (최초 등록 때만)"],
  ["기타", "가족(직계 2인 이상)은 3개월 등록 시 1만원 할인\n개인 암벽화와 장비는 센터에서 구매하거나 대여할 수 있습니다."],
] as const;

const PRIVACY = [
  ["수집 항목", "이름, 전화번호, 이메일(선택)"],
  ["이용 목적", "회원 확인과 로그인, 출석 확인, 회원권 관리, 등반 기록과 랭킹 표시"],
  ["동의 거부", "동의하지 않을 수 있지만, 동의하지 않으면 가입할 수 없어요."],
] as const;

export default function RegisterPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [terms, setTerms] = useState(false);
  const [privacy, setPrivacy] = useState(false);
  const [news, setNews] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [joined, setJoined] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    const digits = phoneDigits(phone);
    const problem = !name.trim() ? "이름을 입력해 주세요."
      : !digits ? "전화번호를 확인해 주세요."
      : !isEmailOrEmpty(email) ? "이메일을 확인해 주세요."
      : !terms || !privacy ? "필수 항목에 동의해 주세요." : "";
    setError(problem);
    if (problem || !digits) return;
    setBusy(true);
    const tail4 = digits.slice(-4);
    const agreedAt = new Date().toISOString();
    // profiles 행은 DB 트리거(handle_new_user)가 만든다
    const { data, error: failed } = await createClient().auth.signUp({
      email: loginEmail(email, digits),
      password: loginPassword(tail4),
      options: { data: { name: name.trim(), phone: digits, phone_tail4: tail4, terms_agreed_at: agreedAt, privacy_agreed_at: agreedAt, news_agreed_at: news ? agreedAt : null } },
    });
    if (failed || !data.user) {
      setBusy(false);
      setError(failed?.code === "user_already_exists" || failed?.code === "email_exists"
        ? (email.trim() ? "이미 가입된 이메일이에요." : "이미 가입된 전화번호예요. 로그인해 주세요.")
        : "가입하지 못했어요. 잠시 후 다시 해주세요.");
      return;
    }
    if (!data.session) return router.replace("/login");
    setJoined(true);
  }

  return (
    <div className="mx-auto max-w-[560px] pb-6 md:py-9">
      <h1 className="mb-5 hidden font-display text-[26px] text-[var(--chalk)] md:block">회원가입</h1>
      <form onSubmit={submit} noValidate className="flex flex-col gap-4 md:gap-5">
        <div className="grid gap-4 md:grid-cols-2 md:gap-2.5">
          <label className="block min-w-0"><span className={fieldLabel}>이름</span><input value={name} onChange={(e) => setName(e.target.value)} maxLength={30} autoComplete="name" placeholder="홍길동" className={field} /></label>
          <label className="block min-w-0">
            <span className={fieldLabel}>전화번호</span>
            <input type="tel" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} maxLength={16} autoComplete="tel" placeholder="010-0000-0000" className={field} />
            <span className="mt-3 block text-[13px] text-[var(--chalk-muted)] md:mt-2">뒤 4자리는 로그인과 출석에 씁니다.</span>
          </label>
        </div>
        <label className="block"><span className={fieldLabel}>이메일 (선택)</span><input type="email" value={email} onChange={(e) => setEmail(e.target.value)} maxLength={100} autoComplete="email" placeholder="example@email.com" className={field} /></label>
        <div className={`${card} flex flex-col gap-[5px] px-[18px] py-3.5 md:px-[22px]`}>
          <ConsentRow bold label="모두 동의합니다" checked={terms && privacy && news} onChange={(v) => { setTerms(v); setPrivacy(v); setNews(v); }} />
          <ConsentRow label="(필수) 이용약관" title="이용약관" checked={terms} onChange={setTerms}><ConsentNotice rows={TERMS} /></ConsentRow>
          <ConsentRow label="(필수) 개인정보 수집과 이용" title="개인정보 수집과 이용" checked={privacy} onChange={setPrivacy}><ConsentNotice rows={PRIVACY} /></ConsentRow>
          <ConsentRow label="(선택) 센터 소식 받기" checked={news} onChange={setNews} />
        </div>
        {error && <p role="alert" className="text-[13px] text-[#d63b40]">{error}</p>}
        <button type="submit" disabled={busy} className={button.primary}>{busy ? "가입 중..." : "다음"}</button>
      </form>
      {joined && <ClimberPicker onDone={() => { router.replace("/"); router.refresh(); }} />}
    </div>
  );
}
