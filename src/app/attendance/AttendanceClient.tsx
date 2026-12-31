"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import Image from "next/image";
import Link from "next/link";
import { ChevronRight, House } from "lucide-react";
import FeedPhotoSlider from "@/components/attendance/feed-photo-slider";
import { ChallengeBadge } from "@/components/gamification/ChallengeBadge";
import { Climber, ClimberFace } from "@/components/gamification/Climber";
import { Pill, ProgressBar } from "@/components/gamification/Scene";
import { button, card } from "@/components/ui/kit";
import { CLIMBER_LABELS } from "@/lib/gamification/art";
import type { AttendanceResult } from "@/lib/attendance";
import { newLogHref } from "@/lib/new-log-href";
import type { ClimberLook } from "@/lib/gamification/look";
import type { ClimberType } from "@/types/database";

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "지우기", "0", "확인"];
type Candidate = { id: string; name: string; climberType: ClimberType | null; look: ClimberLook };

const FAILED = "연결이 끊겼어요. 다시 눌러 주세요.";
async function request<T>(url: string, init?: RequestInit): Promise<{ data: T } | { error: string }> {
  try {
    const res = await fetch(url, { cache: "no-store", ...init });
    const data = await res.json();
    return res.ok ? { data } : { error: typeof data?.error === "string" ? data.error : FAILED };
  } catch {
    return { error: FAILED };
  }
}

export default function AttendanceClient({ self, today }: { self: boolean; today: string }) {
  const [digits, setDigits] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(self);
  const [people, setPeople] = useState<Candidate[] | null>(null);
  const [result, setResult] = useState<AttendanceResult | null>(null);
  const started = useRef(false);

  const reset = useCallback(() => {
    setDigits("");
    setError("");
    setPeople(null);
    setResult(null);
  }, []);

  // 홈에서 "출석하기"를 누르고 들어온 본인은 바로 출석한다
  useEffect(() => {
    if (!self || started.current) return;
    started.current = true;
    request<AttendanceResult>("/api/me/attendance", { method: "POST" }).then((res) => {
      setBusy(false);
      if ("error" in res) setError(res.error);
      else setResult(res.data);
    });
  }, [self]);

  // 여러 명이 쓰는 센터 화면은 다음 사람을 위해 스스로 처음으로 돌아간다
  useEffect(() => {
    if (self || !result) return;
    const t = setTimeout(reset, result.achievements.length ? 8000 : 5000);
    return () => clearTimeout(t);
  }, [self, result, reset]);

  async function submit(tail4: string, profileId: string) {
    setBusy(true);
    const res = await request<AttendanceResult>("/api/attendance", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tail4, profileId }),
    });
    setBusy(false);
    setPeople(null);
    if ("error" in res) return setError(res.error);
    setDigits("");
    setResult(res.data);
  }

  async function check() {
    if (digits.length !== 4) return setError("전화번호 뒤 4자리를 눌러 주세요.");
    setError("");
    setBusy(true);
    const res = await request<Candidate[]>(`/api/attendance/profiles?tail4=${digits}`);
    if ("error" in res || res.data.length !== 1) setBusy(false);
    if ("error" in res) return setError(res.error);
    if (res.data.length === 0) return setError("등록된 회원이 없어요. 번호를 확인해 주세요.");
    if (res.data.length === 1) return submit(digits, res.data[0].id);
    setPeople(res.data);
  }

  function press(key: string) {
    if (busy) return;
    if (key === "확인") return void check();
    setError("");
    if (key === "지우기") setDigits((d) => d.slice(0, -1));
    else setDigits((d) => (d.length < 4 ? d + key : d));
  }

  useEffect(() => {
    if (self) return;
    function onKeyDown(e: KeyboardEvent) {
      if (result) {
        if (e.key === "Enter") { e.preventDefault(); reset(); }
        return;
      }
      if (people) return;
      const key = /^\d$/.test(e.key) ? e.key : e.key === "Backspace" ? "지우기" : e.key === "Enter" ? "확인" : null;
      if (!key) return;
      e.preventDefault();
      press(key);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  if (result) return <Done result={result} self={self} today={today} onClose={reset} />;

  if (self) {
    return (
      <div className="flex min-h-[70vh] flex-col items-center justify-center gap-6 text-center">
        {busy
          ? <p role="status" className="text-[15px] text-[var(--chalk-muted)]">출석하는 중...</p>
          : <><p role="alert" className="text-[16px] font-semibold text-[var(--chalk)]">{error}</p><Link href="/" className={`${button.primary} max-w-[320px]`}>홈으로</Link></>}
      </div>
    );
  }

  return (
    <div className="md:flex md:min-h-[100dvh] md:items-center md:gap-12 md:py-8">
      <Link href="/" aria-label="홈으로" className="absolute right-6 top-6 z-10 hidden h-12 w-12 items-center justify-center rounded-2xl bg-white text-[var(--chalk)] shadow-sm md:flex"><House size={20} /></Link>
      <div className="mx-auto w-full max-w-[480px] md:flex-1">
        {people ? (
          <div className="text-center">
            <h1 className="mt-2 font-display text-[24px] text-[var(--chalk)] md:text-[32px]">누구신가요?</h1>
            <p className="mb-4 mt-4 text-[14px] text-[var(--chalk-muted)]">뒤 4자리가 같은 회원이 {people.length}명 있어요</p>
            <ul className={`${card} divide-y divide-[var(--border)] px-[18px] py-4 text-left`}>
              {people.map((p) => (
                <li key={p.id}>
                  <button type="button" disabled={busy} onClick={() => submit(digits, p.id)} className="flex h-[68px] w-full items-center gap-3 disabled:opacity-50">
                    {p.climberType
                      ? <ClimberFace type={p.climberType} look={p.look} className="h-[42px] w-[42px]" />
                      : <span aria-hidden className="flex h-[42px] w-[42px] items-center justify-center rounded-full bg-[var(--primary-muted)] text-[15px] font-semibold text-[var(--primary)]">{p.name.slice(0, 1)}</span>}
                    <span className="flex-1 text-left">
                      <span className="block text-[15px] font-semibold text-[var(--chalk)]">{p.name}</span>
                      {p.climberType && <span className="block text-[13px] text-[var(--chalk-muted)]">{CLIMBER_LABELS[p.climberType].name}</span>}
                    </span>
                    <ChevronRight className="h-5 w-5 text-[var(--chalk-muted)]" aria-hidden />
                  </button>
                </li>
              ))}
            </ul>
            <button type="button" onClick={reset} className={`${button.ghost} mt-2`}>번호 다시 누르기</button>
          </div>
        ) : (
          <>
            <h1 className="mt-2 text-center text-[18px] font-semibold text-[var(--chalk)] md:text-[24px]">전화번호 뒤 4자리를 눌러주세요</h1>
            <div role="status" aria-label={`${digits.length}자리 입력함`} className="my-6 flex justify-center gap-2.5 md:gap-4">
              {[0, 1, 2, 3].map((i) => (
                <span key={i} className={`h-[27px] w-[27px] rounded-full border-[1.5px] border-[var(--primary)] md:h-9 md:w-9 ${i < digits.length ? "bg-[var(--primary)]" : ""}`} />
              ))}
            </div>
            <div className="grid grid-cols-3 gap-2 md:gap-3">
              {KEYS.map((key) => (
                <button key={key} type="button" disabled={busy} onClick={() => press(key)}
                  className={`h-[65px] rounded-[20px] shadow-[0_6px_16px_rgba(23,60,38,.06)] transition active:scale-95 disabled:opacity-60 md:h-[88px] ${
                    key === "확인" ? "bg-[var(--primary)] text-[15px] font-semibold text-white md:text-[20px]"
                      : key === "지우기" ? "bg-[var(--primary-muted)] text-[15px] font-semibold text-[var(--primary)] md:text-[20px]"
                      : "bg-white font-display text-[26px] text-[var(--chalk)] md:text-[34px]"}`}>
                  {key === "확인" && busy ? "확인 중" : key}
                </button>
              ))}
            </div>
            <p role="alert" className="mt-5 min-h-6 text-center text-[15px] font-medium text-[#d13438]">{error}</p>
          </>
        )}
      </div>
      <SidePanel />
    </div>
  );
}

/** 센터 태블릿에서만 보이는 가입 QR과 사진 */
function SidePanel() {
  const origin = useSyncExternalStore(() => () => {}, () => window.location.origin, () => "");
  const url = origin && `${origin}/member/register`;
  return (
    <aside className="hidden h-[calc(100dvh-64px)] flex-1 flex-col gap-5 md:flex">
      <div className={`${card} flex items-center gap-5 p-5`}>
        {url && (
          <Image src={`https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=${encodeURIComponent(url)}`} alt="회원가입 QR코드" width={160} height={160} className="h-24 w-24" />
        )}
        <div>
          <p className="font-display text-[22px] text-[var(--chalk)]">처음 오셨나요?</p>
          <p className="mt-1 text-[14px] text-[var(--chalk-muted)]">QR코드를 찍으면 가입할 수 있어요</p>
        </div>
      </div>
      <FeedPhotoSlider />
    </aside>
  );
}

function daysLeft(end: string, today: string) {
  return Math.round((Date.parse(end) - Date.parse(today)) / 86_400_000);
}

function Done({ result, self, today, onClose }: { result: AttendanceResult; self: boolean; today: string; onClose: () => void }) {
  const { monthly, achievements, membershipEnd } = result;
  const left = membershipEnd ? daysLeft(membershipEnd, today) : null;
  return (
    <div role="dialog" aria-modal="true" aria-label="출석 완료" className="fixed inset-0 z-[70] flex flex-col bg-[linear-gradient(#c8ecd7,#eef8f1)] md:items-center md:justify-center md:bg-[#eef8f1]">
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center overflow-y-auto px-6 py-8 text-center md:flex-none">
        <Pill>출석 완료</Pill>
        <Climber type={result.climberType} look={result.look} pose="wave" className="mt-4 h-[min(298px,38vh)] w-auto" />
        <h1 className="mt-4 font-display text-[30px] text-[var(--chalk)]">{result.already ? "오늘은 이미 출석했어요" : "출석했어요!"}</h1>
        <p className="mt-3 text-[15px] text-[#4d6b58]">
          {!self && `${result.name}님, `}{result.monthCount != null ? `이번 달 ${result.monthCount}번째 방문` : "오늘도 즐겁게 올라요"}
        </p>
        {left != null && <p className={`mt-1 text-[13px] ${left <= 7 ? "font-semibold text-[#d13438]" : "text-[#4d6b58]"}`}>회원권 {left === 0 ? "오늘까지" : `${left}일 남음`}</p>}
        {achievements.length > 0 && (
          <div className="mt-4 rounded-2xl bg-[#fff3cf] px-6 py-3">
            <p className="text-[14px] font-semibold text-[#7a5600]">새 칭호 {achievements.length}개를 받았어요</p>
            <ul className="mt-2 flex justify-center gap-4">
              {achievements.slice(0, 3).map((a) => (
                <li key={a.id} className="flex flex-col items-center gap-1 text-[12px] font-semibold text-[#4a3500]">
                  <ChallengeBadge badgeKey={a.badgeKey} title="" className="w-14" />{a.title}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
      <div className="shrink-0 rounded-t-[28px] bg-white px-5 pb-[calc(12px+var(--safe-area-bottom))] pt-[22px] md:w-full md:max-w-[480px] md:rounded-[28px]">
        {monthly && (
          <div className="mb-3 flex items-center gap-3.5 rounded-[20px] bg-[var(--primary-muted)] p-4">
            <ChallengeBadge badgeKey={monthly.badgeKey} title={monthly.title} className="w-[62px]" />
            <div className="min-w-0 flex-1">
              <p className="mb-2 text-[15px] font-semibold text-[var(--chalk)]">{monthly.title}까지 {monthly.target - monthly.current}번 남았어요</p>
              <ProgressBar value={monthly.current} max={monthly.target} label={monthly.title} />
              <p className="mt-2 text-[13px] text-[var(--chalk-muted)]">{monthly.current}/{monthly.target}</p>
            </div>
          </div>
        )}
        {self ? (
          <>
            <Link href={newLogHref()} className={button.primary}>오늘 기록하기</Link>
            <Link href="/" className={button.ghost}>홈으로</Link>
          </>
        ) : <button type="button" onClick={onClose} className={`${button.primary} mb-2`}>확인</button>}
      </div>
    </div>
  );
}
