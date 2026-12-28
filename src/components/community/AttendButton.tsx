"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { button } from "@/components/ui/kit";
import { addComment } from "@/lib/community/actions";
import { ATTEND } from "@/lib/community/notice-info";

/** 참석 의사를 댓글로 남긴다. 취소하려면 그 댓글을 지우면 된다. */
export function AttendButton({ noticeId, attending, loggedIn }: { noticeId: string; attending: boolean; loggedIn: boolean }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  if (attending) return <p className={`${button.soft} hover:brightness-100`}>참석한다고 댓글로 남겼어요</p>;
  return (
    <div>
      <button type="button" disabled={pending} className={button.primary} onClick={() => {
        if (!loggedIn) return router.push(`/login?next=${encodeURIComponent(`/notice/${noticeId}`)}`);
        setError("");
        start(async () => {
          const result = await addComment("notice", noticeId, ATTEND).catch(() => ({ ok: false as const, error: "연결이 불안정해요. 다시 해주세요." }));
          if (result.ok) router.refresh();
          else setError(result.error);
        });
      }}>{pending ? "남기는 중..." : "참석할게요"}</button>
      {error && <p role="alert" className="mt-2 text-[13px] text-[#d63b40]">{error}</p>}
    </div>
  );
}
