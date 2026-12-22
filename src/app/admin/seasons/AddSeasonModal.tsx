"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { SubmitButton } from "@/components/SubmitButton";
import { SEASON_HALF_LABELS } from "@/types/database";
import type { RankType, SeasonHalf } from "@/types/database";

const HALF_DEFAULT_MONTHS: Record<SeasonHalf, { start: number; end: number }> = {
  spring: { start: 1, end: 6 },
  winter: { start: 7, end: 12 },
};

export default function AddSeasonModal({
  rankType,
  defaultYear,
}: {
  rankType: RankType;
  defaultYear: number;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [year, setYear] = useState(defaultYear);
  const [half, setHalf] = useState<SeasonHalf>("spring");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  function openModal() {
    setYear(defaultYear);
    setHalf("spring");
    setError("");
    setOpen(true);
  }

  function closeModal() {
    if (loading) return;
    setOpen(false);
  }

  async function handleAdd() {
    setError("");
    setLoading(true);
    const supabase = createClient();
    const { start, end } = HALF_DEFAULT_MONTHS[half];
    const { error: err } = await supabase.from("rank_seasons").insert({
      rank_type: rankType,
      year,
      half,
      start_month: start,
      end_month: end,
    });
    setLoading(false);
    if (err) {
      setError(err.code === "23505" ? "이미 등록된 시즌입니다." : err.message);
      return;
    }
    setOpen(false);
    router.refresh();
  }

  return (
    <>
      <button type="button" onClick={openModal} className="btn-primary">
        시즌 추가
      </button>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-season-dialog-title"
          onClick={closeModal}
        >
          <div
            className="card w-full max-w-sm rounded-2xl p-4 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 id="add-season-dialog-title" className="mb-3 text-sm font-semibold text-[var(--chalk)]">
              시즌 추가
            </h2>
            <div className="mb-3">
              <label htmlFor="add-season-year" className="mb-1 block text-sm text-[var(--chalk-muted)]">
                연도
              </label>
              <input
                id="add-season-year"
                type="number"
                value={year}
                onChange={(e) => setYear(Number(e.target.value))}
                className="input-base"
              />
            </div>
            <div className="mb-4">
              <span className="mb-1 block text-sm text-[var(--chalk-muted)]">시즌</span>
              <div className="flex gap-2">
                {(["spring", "winter"] as SeasonHalf[]).map((h) => (
                  <button
                    key={h}
                    type="button"
                    onClick={() => setHalf(h)}
                    className={`flex-1 rounded-lg border px-3 py-2 text-sm font-medium ${
                      half === h
                        ? "border-[var(--chalk)] bg-[var(--chalk)] text-[var(--surface)]"
                        : "border-[var(--border)] text-[var(--chalk-muted)]"
                    }`}
                  >
                    {SEASON_HALF_LABELS[h]}
                  </button>
                ))}
              </div>
            </div>
            {error && <p className="mb-3 text-sm text-red-600">{error}</p>}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={closeModal}
                disabled={loading}
                className="rounded-lg border border-[var(--border)] bg-white px-3 py-2 text-sm font-medium text-[var(--chalk)] hover:bg-[var(--surface-muted)] disabled:opacity-50 dark:bg-[var(--surface)]"
              >
                취소
              </button>
              <SubmitButton
                loading={loading}
                loadingLabel="추가 중..."
                type="button"
                onClick={handleAdd}
                className="btn-primary disabled:pointer-events-none"
              >
                추가
              </SubmitButton>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
