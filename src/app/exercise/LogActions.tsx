"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { recheckGamification } from "@/components/gamification/GamificationGate";
import { button } from "@/components/ui/kit";
import type { LogKind } from "@/lib/gamification/types";
import { deleteLog, requestCompletion } from "./actions";

const OFFLINE = { ok: false as const, error: "연결이 끊겼어요. 다시 시도해 주세요." };

export default function LogActions({ kind, id, approved, canRequest }: { kind: LogKind; id: string; approved: boolean; canRequest: boolean }) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const list = kind === "outdoor" ? "/exercise/outdoor" : "/exercise";

  async function run(action: typeof deleteLog, after: () => void) {
    setBusy(true);
    setError("");
    const res = await action(kind, id).catch(() => OFFLINE);
    setBusy(false);
    dialog.current?.close();
    if (!res.ok) return setError(res.error);
    after();
  }

  return (
    <>
      {error && <p role="alert" className="mb-3 text-[14px] text-[#d13438]">{error}</p>}
      {canRequest && (
        <button type="button" disabled={busy} onClick={() => run(requestCompletion, () => { recheckGamification(); router.refresh(); })} className={`${button.primary} mb-2.5`}>완등 인증 요청하기</button>
      )}
      <div className="flex gap-2.5">
        <Link href={`${list}/${id}/edit`} className={button.soft}>{approved ? "메모 수정" : "수정"}</Link>
        {!approved && <button type="button" onClick={() => dialog.current?.showModal()} className={button.soft}>삭제</button>}
      </div>
      {approved && <p className="mt-3 text-center text-[13px] text-[var(--chalk-muted)]">인증된 완등 기록은 메모만 고칠 수 있어요</p>}

      <dialog ref={dialog} aria-labelledby="delete-title" onClick={(e) => { if (e.target === e.currentTarget && !busy) e.currentTarget.close(); }}
        className="m-auto w-[calc(100%-40px)] max-w-[420px] rounded-[24px] bg-white p-0 backdrop:bg-[#17251d]/65">
        <div className="p-5 text-center">
          <h2 id="delete-title" className="font-display text-[26px] text-[var(--chalk)]">이 기록을 지울까요?</h2>
          <p className="mb-3 mt-2 text-[15px] text-[var(--chalk-muted)]">지우면 되돌릴 수 없어요.</p>
          <div className="flex gap-2.5">
            <button type="button" disabled={busy} onClick={() => dialog.current?.close()} className={button.soft}>그대로 두기</button>
            <button type="button" disabled={busy} onClick={() => run(deleteLog, () => { router.replace(list); router.refresh(); })} className={button.danger}>{busy ? "지우는 중..." : "지우기"}</button>
          </div>
        </div>
      </dialog>
    </>
  );
}
