"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { deleteStory } from "@/lib/community/actions";

export function DeleteStoryButton({ kind, id, after, className = "shrink-0 p-2 text-[13px] text-[var(--chalk-muted)] hover:text-[#d63b40] disabled:opacity-50" }: {
  kind: "text" | "photo";
  id: string;
  /** 지운 뒤 갈 주소 */
  after: string;
  className?: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  async function run() {
    if (!window.confirm("이 글을 지울까요? 사진과 댓글도 함께 지워져요.")) return;
    setBusy(true);
    const result = await deleteStory(kind, id).catch(() => ({ ok: false as const, error: "연결이 불안정해요. 다시 해주세요." }));
    if (!result.ok) {
      window.alert(result.error);
      setBusy(false);
      return;
    }
    router.replace(after);
    router.refresh();
  }
  return <button type="button" onClick={run} disabled={busy} className={className}>{busy ? "삭제 중..." : "삭제"}</button>;
}
