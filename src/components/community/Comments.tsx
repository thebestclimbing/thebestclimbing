"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { MemberFace } from "@/components/gamification/MemberMark";
import { card, field } from "@/components/ui/kit";
import { addComment, deleteComment } from "@/lib/community/actions";
import type { CommentTarget, CommentView } from "@/lib/community/server";

/** 공지, 자유글, 사진이 함께 쓰는 댓글. comments가 null이면 로그인해야 볼 수 있는 댓글이다. */
export function Comments({ target, id, comments, viewerId, loginNext, plain = false }: {
  target: CommentTarget;
  id: string;
  comments: CommentView[] | null;
  viewerId: string | null;
  loginNext: string;
  /** 사진 상세처럼 카드 없이 보여줄 때 */
  plain?: boolean;
}) {
  const router = useRouter();
  const [body, setBody] = useState("");
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const count = comments?.length ?? 0;

  const run = (job: () => Promise<{ ok: true } | { ok: false; error: string }>, done?: () => void) => {
    setError("");
    start(async () => {
      const result = await job().catch(() => ({ ok: false as const, error: "연결이 불안정해요. 다시 해주세요." }));
      if (!result.ok) return setError(result.error);
      done?.();
      router.refresh();
    });
  };

  return (
    <section aria-label="댓글" className={plain ? "" : `${card} p-[18px] md:p-[22px]`}>
      <h2 className={plain ? "sr-only" : "text-[18px] font-semibold text-[var(--chalk)]"}>댓글{count > 0 && ` ${count}`}</h2>
      {count > 0 && (
        <ul className={`divide-y divide-[#e3e9e5] ${plain ? "" : "mt-2"}`}>
          {comments!.map((c) => (
            <li key={c.id} className="flex gap-3 py-3">
              <MemberFace type={c.author.climberType} look={c.author.look} name={c.author.name} size={42} />
              <div className="min-w-0 flex-1">
                <p className="flex items-baseline gap-2 text-[15px] font-semibold text-[var(--chalk)]">
                  <Link href={`/statistics/members/${c.author.id}`} className="truncate">{c.author.name}</Link>
                  <span className="shrink-0 text-[12px] font-normal text-[var(--chalk-muted)]">{c.day}</span>
                </p>
                <p className="mt-0.5 whitespace-pre-wrap break-words text-[14px] leading-[1.55] text-[#4b5a52]">{c.body}</p>
              </div>
              {c.author.id === viewerId && (
                <button type="button" disabled={pending} onClick={() => { if (window.confirm("댓글을 지울까요?")) run(() => deleteComment(target, c.id)); }}
                  className="-m-2 self-start p-2 text-[13px] text-[var(--chalk-muted)] hover:text-[#d63b40]" aria-label="내 댓글 지우기">삭제</button>
              )}
            </li>
          ))}
        </ul>
      )}
      {viewerId ? (
        <form className={`relative ${plain ? "mt-2" : "mt-4"}`} onSubmit={(e) => { e.preventDefault(); if (body.trim() && !pending) run(() => addComment(target, id, body), () => setBody("")); }}>
          <input value={body} onChange={(e) => setBody(e.target.value)} maxLength={1000} placeholder="댓글을 입력하세요" aria-label="댓글" enterKeyHint="send" className={`${field} pr-16`} />
          {body.trim() && <button type="submit" disabled={pending} className="absolute inset-y-0 right-0 px-4 text-[14px] font-semibold text-[var(--primary)] disabled:opacity-50">등록</button>}
        </form>
      ) : (
        <p className="mt-4 text-[14px] text-[var(--chalk-muted)]">
          <Link href={`/login?next=${encodeURIComponent(loginNext)}`} className="font-semibold text-[var(--primary)]">로그인</Link>
          하면 댓글을 {comments ? "남길" : "보고 남길"} 수 있어요.
        </p>
      )}
      {error && <p role="alert" className="mt-2 text-[13px] text-[#d63b40]">{error}</p>}
    </section>
  );
}
