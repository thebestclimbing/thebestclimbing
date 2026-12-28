"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { button, field, fieldLabel, Stepper } from "@/components/ui/kit";
import { createClient } from "@/lib/supabase/client";

type Vehicle = { model: string; seat_count: number; memo: string | null };

export function VehicleForm({ profileId, initial }: { profileId: string; initial: Vehicle | null }) {
  const router = useRouter();
  const [model, setModel] = useState(initial?.model ?? "");
  const [seats, setSeats] = useState(initial?.seat_count ?? 4);
  const [memo, setMemo] = useState(initial?.memo ?? "");
  const [busy, setBusy] = useState<"save" | "delete" | null>(null);
  const [error, setError] = useState("");

  async function run(kind: "save" | "delete") {
    setBusy(kind);
    setError("");
    const table = createClient().from("member_vehicles");
    const { error: failed } = kind === "save"
      ? await table.upsert({ profile_id: profileId, model: model.trim(), seat_count: seats, memo: memo.trim() || null }, { onConflict: "profile_id" })
      : await table.delete().eq("profile_id", profileId);
    if (failed) {
      console.error("[member_vehicles]", failed);
      setError("저장하지 못했어요. 다시 해주세요.");
      setBusy(null);
      return;
    }
    router.replace("/member");
    router.refresh();
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!model.trim()) return setError("차종을 입력해 주세요.");
    run("save");
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      <p className="text-[13px] text-[var(--chalk-muted)]">외벽등반을 갈 때 함께 탈 사람을 정하는 데 씁니다.</p>
      <label className="block"><span className={fieldLabel}>차종</span><input value={model} onChange={(e) => setModel(e.target.value)} maxLength={40} placeholder="셀토스" className={field} /></label>
      <Stepper label="좌석수" value={seats} onChange={setSeats} min={1} max={Math.max(45, seats)} />
      <label className="block"><span className={fieldLabel}>메모</span><textarea value={memo} onChange={(e) => setMemo(e.target.value)} maxLength={200} placeholder="선택" className={`${field} h-20! resize-none py-3.5`} /></label>
      {error && <p role="alert" className="text-[13px] text-[#d63b40]">{error}</p>}
      <div>
        <button type="submit" disabled={busy !== null} className={button.primary}>{busy === "save" ? "저장 중..." : "저장하기"}</button>
        {initial && (
          <button type="button" disabled={busy !== null} onClick={() => { if (window.confirm("등록한 차량 정보를 지울까요?")) run("delete"); }} className={`${button.ghost} mt-2`}>
            {busy === "delete" ? "삭제 중..." : "삭제"}
          </button>
        )}
      </div>
    </form>
  );
}
