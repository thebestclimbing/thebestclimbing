"use client";

import { useState, useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import FeedPhotoSlider from "@/components/attendance/feed-photo-slider";
import { LoadingSpinner } from "@/components/LoadingSpinner";
import { formatPhone } from "@/lib/format";
import { ChallengeBadge } from "@/components/gamification/ChallengeBadge";
import { Climber } from "@/components/gamification/Climber";
import type { ChallengeView } from "@/lib/gamification/types";
import type { ClimberType } from "@/types/database";
import { House } from "lucide-react";

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "지우기", "0", "확인"];

type Celebration = {
  climberType: ClimberType | null;
  monthCount: number | null;
  achievements: ChallengeView[];
};

type ProfileRow = { id: string; name: string; phone: string; membership_end: string | null };

export default function AttendancePage() {
  const [digits, setDigits] = useState("");
  const [message, setMessage] = useState<{ type: "ok" | "error"; text: string; celebration?: Celebration } | null>(null);
  const [loading, setLoading] = useState(false);
  const [selectModal, setSelectModal] = useState<ProfileRow[] | null>(null);
  const defaultBase = process.env.NEXT_PUBLIC_APP_URL || "https://thebestclmbing.vercel.app";
  const [registerUrl, setRegisterUrl] = useState(`${defaultBase}/member/register`);
  useEffect(() => {
    if (typeof window !== "undefined") {
      setRegisterUrl(`${window.location.origin}/member/register`);
    }
  }, []);

  // 결과 모달 자동 닫기 (받은 챌린지가 있으면 조금 더 오래 보여준다)
  useEffect(() => {
    if (!message) return;
    const t = setTimeout(() => {
      setMessage(null);
    }, message.celebration?.achievements.length ? 7000 : 3000);
    return () => clearTimeout(t);
  }, [message]);

  function handleKey(key: string) {
    if (key === "지우기") {
      setDigits((d) => d.slice(0, -1));
      setMessage(null);
      setSelectModal(null);
      return;
    }
    if (key === "확인") {
      if (digits.length !== 4) {
        setMessage({ type: "error", text: "전화번호 뒤 4자리를 입력해 주세요." });
        return;
      }
      doCheck();
      return;
    }
    if (digits.length < 4) {
      setDigits((d) => d + key);
      setMessage(null);
      setSelectModal(null);
    }
  }

  // PC: 키보드로 숫자/지우기/확인 입력
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      const target = e.target as HTMLElement;
      if (target.closest("input") || target.closest("textarea") || target.closest("[contenteditable]")) return;

      const key = e.key;
      // 결과 팝업이 열려 있을 때 엔터는 팝업만 닫기 (확인 버튼과 중복 방지)
      if (message && key === "Enter") {
        e.preventDefault();
        setMessage(null);
        return;
      }
      if (key >= "0" && key <= "9") {
        e.preventDefault();
        handleKey(key);
        return;
      }
      if (key === "Backspace") {
        e.preventDefault();
        handleKey("지우기");
        return;
      }
      if (key === "Enter") {
        e.preventDefault();
        handleKey("확인");
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [digits, loading, message]);

  function isMembershipExpired(membershipEnd: string | null): boolean {
    if (!membershipEnd) return false;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const end = new Date(membershipEnd + "T12:00:00");
    end.setHours(0, 0, 0, 0);
    return today > end;
  }

  async function submitAttendance(
    tail4: string,
    profileId: string,
    _profileName: string,
    membershipEnd: string | null
  ) {
    if (isMembershipExpired(membershipEnd)) {
      setMessage({
        type: "error",
        text: "회원권이 종료되었습니다. 출석체크가 불가능합니다. 회원권 갱신 후 이용해 주세요.",
      });
      setSelectModal(null);
      return;
    }

    setLoading(true);
    setMessage(null);
    const res = await fetch("/api/attendance", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tail4, profileId }),
    });
    const data = await res.json().catch(() => ({}));
    setLoading(false);
    setSelectModal(null);
    if (!res.ok) {
      setMessage({ type: "error", text: data.error ?? "출석 등록에 실패했습니다." });
      return;
    }
    if (data.already) {
      setMessage({ type: "ok", text: "오늘 이미 출석체크되었습니다." });
      setDigits("");
      return;
    }
    const dday = formatDday(data.membershipEnd ?? null);
    const expiryText = data.membershipEnd
      ? ` 회원권 만료: ${data.membershipEnd} (${dday})`
      : "";
    setMessage({
      type: "ok",
      text: `${data.profileName}님 출석 완료되었습니다.${expiryText}`,
      celebration: {
        climberType: data.climberType ?? null,
        monthCount: data.monthCount ?? null,
        achievements: Array.isArray(data.achievements) ? data.achievements : [],
      },
    });
    setDigits("");
  }

  async function doCheck() {
    setLoading(true);
    setMessage(null);
    const res = await fetch(`/api/attendance/profiles?tail4=${encodeURIComponent(digits)}`);
    let profiles: ProfileRow[] = [];
    let errorText = "등록된 회원이 없습니다.";
    if (res.ok) {
      const data = await res.json();
      profiles = Array.isArray(data) ? data : [];
    } else {
      const data = await res.json().catch(() => ({}));
      if (typeof data?.error === "string") errorText = data.error;
    }
    setLoading(false);

    if (!profiles.length) {
      setMessage({ type: "error", text: errorText });
      return;
    }
    if (profiles.length === 1) {
      await submitAttendance(
        digits,
        profiles[0].id,
        profiles[0].name,
        profiles[0].membership_end
      );
      return;
    }
    setSelectModal(profiles);
  }

  function formatDday(isoDate: string | null): string {
    if (!isoDate) return "-";
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const end = new Date(isoDate + "T12:00:00");
    end.setHours(0, 0, 0, 0);
    const diff = Math.ceil((end.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
    if (diff > 0) return `D-${diff}`;
    if (diff === 0) return "D-Day";
    return `D+${-diff}`;
  }

  function closeResultModal() {
    setMessage(null);
  }

  return (
    <div className="relative mx-auto flex min-h-screen max-w-5xl flex-col px-4 py-4 md:h-[100dvh] md:min-h-0 md:flex-row md:items-stretch md:justify-center md:overflow-hidden md:py-0 md:gap-10 lg:gap-14 lg:px-6 xl:gap-16 xl:px-8">
      {/* 왼쪽: 출석체크 (숫자 입력 + 키패드) - PC에서 화면 꽉 채움 */}
      <div className="flex flex-1 flex-col items-center justify-center md:min-h-0 md:min-w-0 md:py-6">
        <div className="mx-auto flex w-full max-w-[390px] flex-1 flex-col md:max-w-[468px] md:min-h-0 lg:max-w-[520px]">
          <div className="card mb-3 w-full flex-shrink-0 rounded-2xl p-4 text-center text-2xl tracking-[0.5em] text-[var(--chalk)] md:mb-4 md:p-5 md:text-3xl lg:p-6 lg:text-4xl">
            {digits.padEnd(4, "·")}
          </div>
          <div className="grid w-full flex-1 grid-cols-3 grid-rows-4 gap-2 min-h-0 md:gap-3 lg:gap-4">
          {KEYS.map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => handleKey(key)}
              disabled={loading && key === "확인"}
              className={
                key === "확인"
                  ? "col-span-1 inline-flex h-full min-h-0 items-center justify-center gap-2 rounded-xl bg-[var(--primary)] py-3 font-medium text-white transition hover:bg-[var(--primary-hover)] active:scale-95 disabled:opacity-50 disabled:pointer-events-none md:py-5 md:text-lg lg:py-6 lg:text-xl"
                  : key === "지우기"
                    ? "h-full min-h-0 rounded-xl border border-[var(--border)] py-3 text-sm transition hover:bg-[var(--surface-muted)] active:scale-95 md:py-5 lg:py-6 lg:text-base inline-flex items-center justify-center"
                    : "h-full min-h-0 rounded-xl border border-[var(--border)] py-3 text-lg font-medium transition hover:bg-[var(--surface-muted)] active:scale-95 md:py-5 md:text-xl lg:py-6 lg:text-2xl inline-flex items-center justify-center"
              }
            >
              {key === "확인" && loading ? (
                <>
                  <LoadingSpinner size="sm" className="text-white" />
                  확인 중...
                </>
              ) : (
                key
              )}
            </button>
          ))}
          </div>
        </div>
      </div>

      {/* 오른쪽: 위아래 1:2 분할 */}
      {registerUrl && (
        <div className="mt-6 flex flex-1 flex-col md:mt-0 md:min-w-0">
          {/* 위쪽 1: 회원가입 QR */}
          <div className="flex flex-[1] flex-col items-center justify-start md:pt-16">
            <p className="mb-3 text-center text-2xl font-black tracking-widest uppercase bg-gradient-to-r from-emerald-600 via-teal-500 to-emerald-600 bg-clip-text text-transparent drop-shadow-lg md:text-3xl">Sign Up</p>
            <a
              href="/member/register"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-block rounded-xl border-2 border-[var(--border)] bg-white p-2"
              aria-label="회원가입 QR코드"
            >
              <Image
                src={`https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=${encodeURIComponent(registerUrl)}`}
                alt="회원가입 링크 QR코드"
                width={160}
                height={160}
                className="block h-20 w-20 md:h-24 md:w-24 lg:h-28 lg:w-28"
              />
            </a>
          </div>
          {/* 아래쪽 2: 피드 사진 슬라이더 */}
          <div className="flex h-72 flex-col gap-2 p-2 md:h-auto md:flex-[2] md:pb-6">
            <p className="text-center text-2xl font-black tracking-widest uppercase bg-gradient-to-r from-emerald-600 via-teal-500 to-emerald-600 bg-clip-text text-transparent drop-shadow-lg md:text-3xl">Our Best Climb!!</p>
            <FeedPhotoSlider />
          </div>
        </div>
      )}

      {/* 메인으로 - 우측 상단 버튼 (PC에서만 표시) */}
      <Link
        href="/"
        className="absolute right-4 top-4 z-10 hidden rounded-xl border border-[var(--border)] bg-[var(--surface)] p-2.5 text-[var(--chalk)] shadow-sm transition hover:bg-[var(--surface-muted)] md:right-6 md:top-6 md:inline-flex md:p-3"
        aria-label="메인으로"
      >
        <House size={20} />
      </Link>

      {/* 결과 모달: 확인 버튼 누르면 닫고 새로고침 */}
      {message && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-4 sm:items-center"
          onClick={closeResultModal}
        >
          <div
            className="w-full max-w-sm rounded-t-2xl bg-[var(--surface)] p-6 shadow-lg sm:rounded-2xl border border-[var(--border)]"
            onClick={(e) => e.stopPropagation()}
          >
            {message.celebration && <AttendanceCelebration {...message.celebration} />}
            <p
              className={`mb-6 text-center text-sm ${
                message.type === "ok" ? "text-green-600 dark:text-green-400" : "text-red-600 dark:text-red-400"
              }`}
            >
              {message.text}
            </p>
            <button
              type="button"
              onClick={closeResultModal}
              className="w-full rounded-xl bg-[var(--primary)] py-3 font-medium text-white transition hover:bg-[var(--primary-hover)]"
            >
              확인
            </button>
          </div>
        </div>
      )}

      {/* 2명 이상일 때 회원 선택 모달 */}
      {selectModal && selectModal.length > 1 && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-4 sm:items-center"
          onClick={() => setSelectModal(null)}
        >
          <div
            className="w-full max-w-sm rounded-t-2xl bg-[var(--surface)] p-6 shadow-lg sm:rounded-2xl border border-[var(--border)]"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="mb-4 text-lg font-semibold text-[var(--chalk)]">
              회원 선택
            </h3>
            <p className="mb-4 text-sm text-[var(--chalk-muted)]">
              전화번호 뒤 4자리가 같은 회원이 여러 명입니다. 출석할 회원을 선택하세요.
            </p>
            <ul className="flex flex-col gap-2">
              {selectModal.map((p) => (
                <li key={p.id}>
                  <button
                    type="button"
                    onClick={() => submitAttendance(digits, p.id, p.name, p.membership_end)}
                    disabled={loading}
                    className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-left text-[var(--chalk)] transition hover:bg-[var(--primary-muted)] active:scale-[0.98] disabled:opacity-50 disabled:pointer-events-none"
                  >
                    {loading ? (
                      <span className="inline-flex items-center gap-2">
                        <LoadingSpinner size="sm" />
                        출석 처리 중...
                      </span>
                    ) : (
                      <>
                        <span className="font-medium">{p.name}</span>
                        {p.phone && (
                          <span className="ml-2 text-sm text-[var(--chalk-muted)]">{formatPhone(p.phone)}</span>
                        )}
                        <span className="mt-1 block text-xs text-[var(--chalk-muted)]">
                          회원권 만료: {p.membership_end ?? "-"} ({formatDday(p.membership_end)})
                        </span>
                      </>
                    )}
                  </button>
                </li>
              ))}
            </ul>
            <button
              type="button"
              onClick={() => setSelectModal(null)}
              className="mt-4 w-full rounded-xl border border-[var(--border)] py-2.5 text-sm text-[var(--chalk-muted)]"
            >
              취소
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/** 여러 회원이 쓰는 공용 화면이라 축하만 보여준다. 칭호 달기는 본인 앱에서 한다. */
function AttendanceCelebration({ climberType, monthCount, achievements }: Celebration) {
  return (
    <div className="mb-4 flex flex-col items-center text-center">
      {climberType && <Climber type={climberType} pose="wave" className="h-40 w-auto" />}
      <p className="mt-3 text-2xl font-black text-[var(--chalk)]">출석했어요!</p>
      {monthCount != null && <p className="mt-1 text-sm text-[var(--chalk-muted)]">이번 달 {monthCount}번째 방문</p>}
      {achievements.length > 0 && (
        <div className="mt-4 w-full rounded-2xl bg-[#fff3cf] p-4">
          <p className="text-sm font-semibold text-[#7a5600]">새 칭호 {achievements.length}개를 받았어요</p>
          <ul className="mt-3 flex flex-wrap justify-center gap-4">
            {achievements.slice(0, 3).map((a) => (
              <li key={a.id} className="flex flex-col items-center gap-1 text-xs font-semibold text-[#4a3500]">
                <ChallengeBadge badgeKey={a.badgeKey} title="" className="w-16" />
                {a.title}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
