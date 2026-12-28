"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { deleteLog } from "../actions";
import { LoadingSpinner } from "@/components/LoadingSpinner";

export default function OutdoorExerciseLogEdit({
  logId,
}: {
  logId: string;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleDelete() {
    if (!confirm("이 기록을 삭제할까요?")) return;
    setLoading(true);
    setError("");
    const res = await deleteLog("outdoor", logId).catch(() => ({ ok: false as const, error: "연결이 끊겼어요. 다시 시도해 주세요." }));
    setLoading(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    router.push("/exercise/outdoor");
    router.refresh();
  }

  return (
    <div className="flex gap-2">
      <Link
        href={`/exercise/outdoor/${logId}/edit`}
        className="btn-outline rounded-lg px-4 py-2 text-sm"
      >
        수정
      </Link>
      <button
        type="button"
        onClick={handleDelete}
        disabled={loading}
        className="inline-flex items-center gap-2 rounded-lg border border-red-300 px-4 py-2 text-sm font-medium text-red-600 hover:bg-red-50 disabled:opacity-50 disabled:pointer-events-none dark:border-red-800 dark:hover:bg-red-950"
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
      {error && (
        <p className="self-center text-sm text-red-600 dark:text-red-400">
          {error}
        </p>
      )}
    </div>
  );
}
