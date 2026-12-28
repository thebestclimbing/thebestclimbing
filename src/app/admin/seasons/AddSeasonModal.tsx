"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Dialog } from "@/components/ui/Dialog";
import { button, ErrorText, field, fieldLabel, pill } from "@/components/ui/kit";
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
      <button type="button" onClick={openModal} className={`${button.primary} w-auto! shrink-0 px-6`}>시즌 추가</button>
      {open && (
        <Dialog title="시즌 추가" onClose={closeModal} footer={<button type="button" onClick={handleAdd} disabled={loading} className={button.primary}>{loading ? "추가 중..." : "추가하기"}</button>}>
          <label className="block"><span className={fieldLabel}>연도</span><input type="number" value={year} onChange={(e) => setYear(Number(e.target.value))} className={field} /></label>
          <div role="group" aria-label="시즌" className="mt-4">
            <span className={fieldLabel}>시즌</span>
            <div className="grid grid-cols-2 gap-2.5">
              {(["spring", "winter"] as SeasonHalf[]).map((h) => <button key={h} type="button" aria-pressed={half === h} onClick={() => setHalf(h)} className={pill(half === h)}>{SEASON_HALF_LABELS[h]}</button>)}
            </div>
          </div>
          <div className="mt-3"><ErrorText>{error}</ErrorText></div>
        </Dialog>
      )}
    </>
  );
}
