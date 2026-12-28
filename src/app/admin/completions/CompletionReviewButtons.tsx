"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ErrorText, smallButton } from "@/components/ui/kit";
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

  return (
    <div>
      <div className="flex gap-2">
        <button type="button" onClick={() => review("approve")} disabled={!!loading} className={smallButton.primary}>{loading === "approve" ? "처리 중..." : "인증"}</button>
        <button type="button" onClick={() => review("reject")} disabled={!!loading} className={smallButton.muted}>{loading === "reject" ? "처리 중..." : "인증 안 됨"}</button>
      </div>
      <ErrorText>{error}</ErrorText>
    </div>
  );
}
