"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { LoadingSpinner } from "@/components/LoadingSpinner";

export default function RouteDeleteButton({
  routeId,
  routeName,
}: {
  routeId: string;
  routeName: string;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleDelete() {
    if (!confirm(`"${routeName}" 루트를 삭제할까요?`)) return;
    setError("");
    setLoading(true);
    const supabase = createClient();
    const { error: err } = await supabase.from("routes").delete().eq("id", routeId);
    setLoading(false);
    if (err) {
      setError(
        err.code === "23503"
          ? "운동일지 기록이 있어 삭제할 수 없습니다. 대신 보관해 주세요."
          : err.message
      );
      return;
    }
    router.refresh();
  }

  return (
    <div className="inline-flex flex-col items-start gap-1">
      <button
        type="button"
        onClick={handleDelete}
        disabled={loading}
        className="inline-flex items-center gap-1.5 rounded-lg border border-red-300 px-2.5 py-1.5 text-xs font-medium text-red-600 transition hover:bg-red-50 disabled:opacity-50 disabled:pointer-events-none dark:border-red-800 dark:text-red-400 dark:hover:bg-red-950"
      >
        {loading ? (
          <>
            <LoadingSpinner size="sm" className="text-red-600 dark:text-red-400" />
            삭제 중...
          </>
        ) : (
          "삭제"
        )}
      </button>
      {error && <p className="text-xs text-red-600">{error}</p>}
    </div>
  );
}
