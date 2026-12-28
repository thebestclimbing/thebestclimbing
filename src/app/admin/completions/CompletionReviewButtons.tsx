"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LoadingSpinner } from "@/components/LoadingSpinner";
import type { LogKind } from "@/lib/gamification/types";
import { reviewCompletion } from "./actions";

export function CompletionReviewButtons({ logId, kind }: { logId: string; kind: LogKind }) {
  const router = useRouter();
  const [loading, setLoading] = useState<"approve" | "reject" | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function review(decision: "approve" | "reject") {
    if (decision === "reject" && !confirm("이 완등을 인증하지 않을까요? 회원의 스탬프와 관련 칭호가 빠지고, 회원에게 안내됩니다.")) return;
    setLoading(decision);
    setError(null);
    const res = await reviewCompletion(kind, logId, decision).catch(() => ({ ok: false as const, error: "연결이 끊겼습니다. 새로고침 후 확인해 주세요." }));
    setLoading(null);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    router.refresh();
  }

  const base = "inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium transition disabled:opacity-50";
  return (
    <div className="inline-flex flex-col items-start gap-1">
      <div className="flex gap-2">
        <button type="button" onClick={() => review("approve")} disabled={!!loading} className={`${base} bg-green-600 text-white hover:bg-green-700`}>
          {loading === "approve" && <LoadingSpinner size="sm" className="text-white" />}
          인증
        </button>
        <button type="button" onClick={() => review("reject")} disabled={!!loading} className={`${base} border border-[var(--border)] text-[var(--chalk-muted)] hover:bg-[var(--surface-muted)]`}>
          {loading === "reject" && <LoadingSpinner size="sm" />}
          인증 안 됨
        </button>
      </div>
      {error && <span className="text-xs text-red-600 dark:text-red-400">{error}</span>}
    </div>
  );
}
