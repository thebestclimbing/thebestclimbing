"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ErrorText, smallButton } from "@/components/ui/kit";
import { createClient } from "@/lib/supabase/client";

/** 벽에서 사라진 코스는 지우지 않고 보관한다. 회원의 스탬프와 기록이 남는다. */
export default function RouteArchiveButton({ routeId, routeName, archived }: { routeId: string; routeName: string; archived: boolean }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function toggle() {
    if (!archived && !confirm(`"${routeName}" 코스를 보관할까요? 새 기록은 남길 수 없지만 회원의 스탬프와 기록은 그대로 남습니다.`)) return;
    setLoading(true);
    setError("");
    const { error: err } = await createClient()
      .from("routes")
      .update({ archived_at: archived ? null : new Date().toISOString() })
      .eq("id", routeId);
    setLoading(false);
    if (err) return setError(err.message);
    router.refresh();
  }

  return (
    <div className="inline-flex flex-col items-start gap-1">
      <button
        type="button"
        onClick={toggle}
        disabled={loading}
        className={smallButton.muted}
      >
        {archived ? "보관 해제" : "보관"}
      </button>
      <ErrorText>{error}</ErrorText>
    </div>
  );
}
