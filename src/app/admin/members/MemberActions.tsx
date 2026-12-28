"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { InfoRows } from "@/components/InfoRows";
import { Dialog } from "@/components/ui/Dialog";
import { button, ErrorText, field, fieldLabel, pill, smallButton } from "@/components/ui/kit";
import { deleteMember } from "./actions";
import { formatDateKST, formatDateTimeKST } from "@/lib/date";

type ProfileRow = {
  id: string;
  name: string;
  email: string | null;
  phone: string;
  phone_tail4: string;
  membership_start: string | null;
  membership_end: string | null;
  membership_paused?: boolean;
  membership_paused_at: number | null; // YYYYMMDD 정수
  role: string;
  created_at: string;
};

function todayISO(): string {
  return new Date().toISOString().slice(0, 10);
}

function addMonths(isoDate: string | null, months: number): string {
  const d = isoDate ? new Date(isoDate + "T12:00:00") : new Date();
  d.setMonth(d.getMonth() + months);
  return d.toISOString().slice(0, 10);
}

function addDays(isoDate: string | null, days: number): string {
  const d = isoDate ? new Date(isoDate + "T12:00:00") : new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

/** 회원권이 이미 만료되었는지 (종료일 없거나 오늘 > 종료일) */
function isMembershipExpired(membershipEnd: string | null): boolean {
  if (!membershipEnd) return true;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const end = new Date(membershipEnd + "T12:00:00");
  end.setHours(0, 0, 0, 0);
  return today > end;
}

/** 연장 모달용 종료일 계산: 미만료면 기존 종료일+연장개월, 만료됐으면 오늘+연장개월 */
function getExtendedEndDate(membershipEnd: string | null, extendMonths: number): string {
  const today = todayISO();
  if (isMembershipExpired(membershipEnd)) return addMonths(today, extendMonths);
  return addMonths(membershipEnd, extendMonths);
}

function daysBetween(fromDate: string, toDate: string): number {
  const from = new Date(fromDate + "T12:00:00").getTime();
  const to = new Date(toDate + "T12:00:00").getTime();
  return Math.floor((to - from) / (24 * 60 * 60 * 1000));
}

function ymdToIso(ymd: number): string {
  const s = String(ymd);
  return `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}`;
}

/** 어제 날짜 YYYYMMDD (정지 당일을 1일로 보이게 하기 위함) */
function yesterdayYmd(): number {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  const y = d.getFullYear();
  const m = d.getMonth() + 1;
  const day = d.getDate();
  return y * 10000 + m * 100 + day;
}

export function MemberActions({
  profile,
  currentUserId,
}: {
  profile: ProfileRow;
  currentUserId?: string;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState<"extend" | "pause" | "resume" | "delete" | null>(null);
  const [error, setError] = useState("");
  const [detailModalOpen, setDetailModalOpen] = useState(false);
  const [extendModalOpen, setExtendModalOpen] = useState(false);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const canDelete = currentUserId != null && profile.id !== currentUserId;
  const [extendMonths, setExtendMonths] = useState<1 | 3>(1);
  const [modalStart, setModalStart] = useState("");
  const [modalEnd, setModalEnd] = useState("");
  const [latestAttendanceLoading, setLatestAttendanceLoading] = useState(false);
  const [latestAttendanceCheckedAt, setLatestAttendanceCheckedAt] = useState<string | null>(null);

  useEffect(() => {
    if (extendModalOpen) {
      setExtendMonths(1);
      setModalStart(todayISO());
      setModalEnd(getExtendedEndDate(profile.membership_end, 1));
    }
  }, [extendModalOpen, profile.membership_end]);

  useEffect(() => {
    let cancelled = false;
    async function loadLatestAttendance() {
      setLatestAttendanceLoading(true);
      setLatestAttendanceCheckedAt(null);
      const supabase = createClient();
      const { data } = await supabase
        .from("attendances")
        .select("checked_at")
        .eq("profile_id", profile.id)
        .order("checked_at", { ascending: false })
        .limit(1);
      if (cancelled) return;
      const row = Array.isArray(data) ? data[0] : null;
      setLatestAttendanceCheckedAt(row?.checked_at ?? null);
      setLatestAttendanceLoading(false);
    }

    if (detailModalOpen) {
      loadLatestAttendance().catch(() => {
        if (cancelled) return;
        setLatestAttendanceCheckedAt(null);
        setLatestAttendanceLoading(false);
      });
    }
    return () => {
      cancelled = true;
    };
  }, [detailModalOpen, profile.id]);

  async function saveMembershipDates() {
    setError("");
    setLoading("extend");
    const supabase = createClient();
    const { error: err } = await supabase
      .from("profiles")
      .update({
        membership_start: modalStart || null,
        membership_end: modalEnd || null,
        membership_paused: false,
        membership_paused_at: null,
      })
      .eq("id", profile.id);
    setLoading(null);
    if (err) {
      setError(err.message);
      return;
    }
    setExtendModalOpen(false);
    router.refresh();
  }

  function applyExtendMonths(months: 1 | 3) {
    setExtendMonths(months);
    setModalStart(todayISO());
    setModalEnd(getExtendedEndDate(profile.membership_end, months));
  }

  async function setPaused(paused: boolean) {
    setError("");
    setLoading(paused ? "pause" : "resume");
    const supabase = createClient();
    if (paused) {
      const { error: err } = await supabase
        .from("profiles")
        .update({
          membership_paused: true,
          membership_paused_at: yesterdayYmd(),
        })
        .eq("id", profile.id);
      setLoading(null);
      if (err) {
        setError(err.message);
        return;
      }
    } else {
      const pausedAtIso =
        profile.membership_paused_at != null
          ? ymdToIso(profile.membership_paused_at)
          : todayISO();
      const days = daysBetween(pausedAtIso, todayISO());
      const newEnd = addDays(profile.membership_end, days);
      const { error: err } = await supabase
        .from("profiles")
        .update({
          membership_paused: false,
          membership_paused_at: null,
          membership_end: newEnd,
        })
        .eq("id", profile.id);
      setLoading(null);
      if (err) {
        setError(err.message);
        return;
      }
    }
    router.refresh();
  }

  const isPaused = profile.membership_paused === true;

  async function remove() {
    setError("");
    setLoading("delete");
    try {
      const result = await deleteMember(profile.id);
      if (!result.ok) return setError(result.error);
      setDeleteModalOpen(false);
      router.refresh();
    } finally {
      setLoading(null);
    }
  }

  /** 처리 중에는 창을 닫지 않는다 */
  const closer = (set: (open: boolean) => void) => () => {
    if (loading) return;
    setError("");
    set(false);
  };
  const busy = !!loading;

  return (
    <>
      <button type="button" onClick={() => setDetailModalOpen(true)} disabled={busy} className={smallButton.muted}>상세</button>
      <button type="button" onClick={() => { setError(""); setExtendModalOpen(true); }} disabled={busy} className={smallButton.soft}>연장</button>
      <button type="button" onClick={() => setPaused(!isPaused)} disabled={busy} className={isPaused ? smallButton.primary : smallButton.danger}>
        {loading === "pause" || loading === "resume" ? "처리 중..." : isPaused ? "시작" : "정지"}
      </button>
      {!extendModalOpen && !deleteModalOpen && <ErrorText>{error}</ErrorText>}

      {detailModalOpen && (
        <Dialog title={profile.name} onClose={closer(setDetailModalOpen)}
          footer={canDelete && <button type="button" onClick={() => { setDetailModalOpen(false); setError(""); setDeleteModalOpen(true); }} disabled={busy} className={`${button.ghost} hover:text-[#d63b40]!`}>회원 삭제</button>}>
          <InfoRows rows={[
            ["이메일", profile.email ?? "-"],
            ["전화번호", profile.phone],
            ["뒤 4자리", profile.phone_tail4],
            ["회원권 시작", profile.membership_start ?? "-"],
            ["회원권 종료", profile.membership_end ?? "-"],
            ["상태", isPaused ? "정지" : "정상"],
            ["역할", profile.role],
            ["가입일", formatDateKST(profile.created_at)],
            ["최근 출석", latestAttendanceLoading ? "조회 중..." : latestAttendanceCheckedAt ? formatDateTimeKST(latestAttendanceCheckedAt) : "-"],
          ]} />
        </Dialog>
      )}

      {extendModalOpen && (
        <Dialog title="회원권 연장" onClose={closer(setExtendModalOpen)}
          footer={<button type="button" onClick={saveMembershipDates} disabled={busy} className={button.primary}>{loading === "extend" ? "저장 중..." : "저장하기"}</button>}>
          <p className="rounded-2xl bg-[#f5f7f6] px-4 py-3 text-[14px] text-[#4b5a52]">{profile.name}님의 지금 회원권<br /><b className="text-[var(--chalk)]">{profile.membership_start ?? "-"} ~ {profile.membership_end ?? "-"}</b></p>
          <div className="mt-4 grid grid-cols-2 gap-2.5">
            {([1, 3] as const).map((m) => <button key={m} type="button" aria-pressed={extendMonths === m} onClick={() => applyExtendMonths(m)} disabled={busy} className={pill(extendMonths === m)}>{m}개월 연장</button>)}
          </div>
          <label className="mt-4 block"><span className={fieldLabel}>회원권 시작일</span><input type="date" value={modalStart} onChange={(e) => setModalStart(e.target.value)} className={field} /></label>
          <label className="mt-4 block"><span className={fieldLabel}>회원권 종료일</span><input type="date" value={modalEnd} onChange={(e) => setModalEnd(e.target.value)} className={field} /></label>
          {isPaused && <p className="mt-3 text-[13px] text-[var(--chalk-muted)]">저장하면 정지가 풀려요</p>}
          <div className="mt-3"><ErrorText>{error}</ErrorText></div>
        </Dialog>
      )}

      {deleteModalOpen && (
        <Dialog title="회원 삭제" onClose={closer(setDeleteModalOpen)} footer={<>
          <button type="button" onClick={closer(setDeleteModalOpen)} disabled={busy} className={button.soft}>취소</button>
          <button type="button" onClick={remove} disabled={busy} className={button.danger}>{loading === "delete" ? "삭제 중..." : "삭제"}</button>
        </>}>
          <p className="text-[14px] leading-6 text-[#4b5a52]"><b className="text-[var(--chalk)]">{profile.name}</b> 회원을 삭제할까요? 로그인 계정과 프로필, 출석, 운동일지 등 관련 데이터가 모두 삭제되고 복구할 수 없어요.</p>
          <div className="mt-3"><ErrorText>{error}</ErrorText></div>
        </Dialog>
      )}
    </>
  );
}
