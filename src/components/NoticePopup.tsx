"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { getTodayISOKST } from "@/lib/date";
import { createClient } from "@/lib/supabase/client";

const STORAGE_KEY = "notice_popup_shown";
/** 오늘 그만 보기: "날짜:공지id". 같은 날 새 공지가 올라오면 다시 띄운다. */
const TODAY_KEY = "notice_popup_hidden_today";
const todayMark = (id: string) => `${getTodayISOKST()}:${id}`;

export function NoticePopup() {
  const pathname = usePathname();
  const isGamePage = pathname.startsWith("/games/speed-climbing");
  const [notice, setNotice] = useState<{ id: string; title: string; body: string; notice_type: string | null } | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (isGamePage) return;
    if (sessionStorage.getItem(STORAGE_KEY) === "1") return;
    const supabase = createClient();
    supabase
      .from("notices")
      .select("id, title, body, notice_type")
      .eq("popup_yn", "Y")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle()
      .then(({ data }) => {
        if (data && localStorage.getItem(TODAY_KEY) !== todayMark(data.id)) {
          setNotice(data);
          setOpen(true);
        }
      });
  }, [isGamePage]);

  useEffect(() => {
    if (open) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => { document.body.style.overflow = ""; };
  }, [open]);

  function close() {
    sessionStorage.setItem(STORAGE_KEY, "1");
    setOpen(false);
  }

  if (!open || !notice || isGamePage) return null;

  function hideToday() {
    if (notice) localStorage.setItem(TODAY_KEY, todayMark(notice.id));
    close();
  }

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-[#17251d]/60 p-5" onClick={close}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={notice.title}
        className="w-full max-w-[400px] rounded-[24px] bg-white px-[18px] pb-3 pt-5"
        onClick={(e) => e.stopPropagation()}
      >
        {notice.notice_type && <p className="text-[13px] text-[var(--chalk-muted)]">{notice.notice_type}</p>}
        <h2 className="mt-2 text-[18px] font-semibold text-[var(--chalk)]">{notice.title}</h2>
        {notice.body && <p className="mt-3 line-clamp-4 whitespace-pre-wrap text-[15px] leading-[22px] text-[var(--chalk)]">{notice.body}</p>}
        <Link href={`/notice/${notice.id}`} onClick={close} className="mt-3 flex h-[54px] items-center justify-center rounded-2xl bg-[var(--primary)] text-[15px] font-semibold text-white hover:bg-[var(--primary-hover)]">
          자세히 보기
        </Link>
        <div className="mt-2 grid grid-cols-2 text-[15px] font-medium text-[var(--chalk-muted)]">
          <button type="button" onClick={hideToday} className="h-12">오늘 그만 보기</button>
          <button type="button" onClick={close} className="h-12">닫기</button>
        </div>
      </div>
    </div>
  );
}
