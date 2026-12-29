"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { button, card, ErrorText, ListCard, ListRow, Tag } from "@/components/ui/kit";
import type { LogKind } from "@/lib/gamification/types";
import { reviewCompletion } from "./actions";
import { CompletionReviewButtons } from "./CompletionReviewButtons";

export type PendingCompletion = { id: string; kind: LogKind; title: string; note: string };

const checkbox = "h-5 w-5 shrink-0 accent-[var(--primary)]";
const keyOf = (r: PendingCompletion) => `${r.kind}-${r.id}`;

/** 기다리는 완등. 여러 건을 골라 한 번에 인증할 수 있다. */
export default function CompletionList({ rows }: { rows: PendingCompletion[] }) {
  const router = useRouter();
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [error, setError] = useState("");
  // 처리된 기록은 목록에서 빠지므로 남아 있는 것만 센다
  const chosen = rows.filter((r) => picked.has(keyOf(r)));
  const all = chosen.length === rows.length;

  function toggle(key: string) {
    const next = new Set(picked);
    if (!next.delete(key)) next.add(key);
    setPicked(next);
  }

  async function approve() {
    if (!window.confirm(`고른 ${chosen.length}건을 모두 인증할까요?`)) return;
    setError("");
    let failed = 0;
    // 한 건씩 처리해야 회원마다 받은 점수와 순위 변화를 정확히 안내할 수 있다
    for (const [i, r] of chosen.entries()) {
      setProgress({ done: i, total: chosen.length });
      const res = await reviewCompletion(r.kind, r.id, "approve").catch(() => ({ ok: false as const }));
      if (!res.ok) failed += 1;
    }
    setProgress(null);
    setPicked(new Set());
    if (failed) setError(`${failed}건은 인증하지 못했어요. 새로고침한 뒤 남아 있는 기록을 다시 확인해 주세요.`);
    router.refresh();
  }

  return (
    <>
      <div className={`${card} mb-4 flex flex-wrap items-center gap-3 px-[18px] py-3.5 md:px-[22px]`}>
        <label className="flex min-h-[44px] flex-1 cursor-pointer whitespace-nowrap items-center gap-3 text-[15px] font-semibold text-[var(--chalk)]">
          <input type="checkbox" checked={all} disabled={!!progress} onChange={() => setPicked(all ? new Set() : new Set(rows.map(keyOf)))} className={checkbox} />모두 고르기
        </label>
        <button type="button" onClick={approve} disabled={!!progress || chosen.length === 0} className={`${button.primary} w-auto! px-6`}>
          {progress ? `인증하는 중 ${progress.done + 1}/${progress.total}` : chosen.length ? `${chosen.length}건 인증` : "골라서 인증"}
        </button>
        <ErrorText>{error}</ErrorText>
      </div>
      <ListCard>
        {rows.map((r) => (
          <ListRow key={keyOf(r)}
            title={<label className="flex cursor-pointer items-center gap-3"><input type="checkbox" checked={picked.has(keyOf(r))} disabled={!!progress} onChange={() => toggle(keyOf(r))} className={checkbox} /><span className="min-w-0 truncate">{r.title}</span></label>}
            tags={<Tag muted={r.kind === "outdoor"}>{r.kind === "indoor" ? "실내" : "외벽"}</Tag>} note={<span className="block pl-8">{r.note}</span>}>
            {!progress && <CompletionReviewButtons logId={r.id} kind={r.kind} />}
          </ListRow>
        ))}
      </ListCard>
    </>
  );
}
