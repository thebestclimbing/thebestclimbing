"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { SubmitButton } from "@/components/SubmitButton";
import { OUTDOOR_LOCATION_LABELS, OUTDOOR_WALL_TYPE_LABELS, HOLD_COLOR_LABELS, formatGrade } from "@/types/database";
import type { GradeDetail, GradeValue, OutdoorLocation, OutdoorWallType, HoldColor } from "@/types/database";

type RouteOption = {
  id: string;
  outdoor_location: string;
  wall_type: string;
  grade_value: string;
  grade_detail: string;
  hold_color: string;
  clip_count: number;
  rank_point: number | null;
};
type InSeasonItem = { pointId: string; rankPoint: number; route: RouteOption };

function labelFor(r: RouteOption): string {
  const locationLabel = OUTDOOR_LOCATION_LABELS[r.outdoor_location as OutdoorLocation] ?? r.outdoor_location;
  const wallLabel = OUTDOOR_WALL_TYPE_LABELS[r.wall_type as OutdoorWallType] ?? r.wall_type;
  const grade = formatGrade(r.grade_value as GradeValue, r.grade_detail as GradeDetail);
  const colorLabel = HOLD_COLOR_LABELS[r.hold_color as HoldColor] ?? r.hold_color;
  return `${locationLabel} ${wallLabel} ${grade} ${colorLabel}`;
}

export default function OutdoorSeasonShuffle({
  seasonId,
  available,
  inSeason,
}: {
  seasonId: string;
  available: RouteOption[];
  inSeason: InSeasonItem[];
}) {
  const router = useRouter();
  const [checkedAvailable, setCheckedAvailable] = useState<Set<string>>(new Set());
  const [checkedInSeason, setCheckedInSeason] = useState<Set<string>>(new Set());
  const [searchAvailable, setSearchAvailable] = useState("");
  const [searchInSeason, setSearchInSeason] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const qAvail = searchAvailable.trim().toLowerCase();
  const filteredAvailable = qAvail
    ? available.filter((r) => labelFor(r).toLowerCase().includes(qAvail))
    : available;

  const qInSeason = searchInSeason.trim().toLowerCase();
  const filteredInSeason = qInSeason
    ? inSeason.filter((r) => labelFor(r.route).toLowerCase().includes(qInSeason))
    : inSeason;

  function toggle(set: Set<string>, setter: (s: Set<string>) => void, id: string) {
    const next = new Set(set);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setter(next);
  }

  function toRows(routes: RouteOption[]) {
    return routes.map((r) => ({
      route_id: r.id,
      season_id: seasonId,
      rank_point: r.rank_point ?? 0,
    }));
  }

  async function handleAdd() {
    if (checkedAvailable.size === 0) return;
    setError("");
    setLoading(true);
    const supabase = createClient();
    const rows = toRows(available.filter((r) => checkedAvailable.has(r.id)));
    const { error: err } = await supabase.from("outdoor_route_season_points").insert(rows);
    setLoading(false);
    if (err) {
      setError(err.message);
      return;
    }
    setCheckedAvailable(new Set());
    router.refresh();
  }

  async function handleAddAll() {
    if (filteredAvailable.length === 0) return;
    setError("");
    setLoading(true);
    const supabase = createClient();
    const rows = toRows(filteredAvailable);
    const { error: err } = await supabase.from("outdoor_route_season_points").insert(rows);
    setLoading(false);
    if (err) {
      setError(err.message);
      return;
    }
    setCheckedAvailable(new Set());
    router.refresh();
  }

  async function handleRemove() {
    if (checkedInSeason.size === 0) return;
    setError("");
    setLoading(true);
    const supabase = createClient();
    const { error: err } = await supabase
      .from("outdoor_route_season_points")
      .delete()
      .in("id", Array.from(checkedInSeason));
    setLoading(false);
    if (err) {
      setError(err.message);
      return;
    }
    setCheckedInSeason(new Set());
    router.refresh();
  }

  async function handleRemoveAll() {
    if (filteredInSeason.length === 0) return;
    setError("");
    setLoading(true);
    const supabase = createClient();
    const { error: err } = await supabase
      .from("outdoor_route_season_points")
      .delete()
      .in("id", filteredInSeason.map((item) => item.pointId));
    setLoading(false);
    if (err) {
      setError(err.message);
      return;
    }
    setCheckedInSeason(new Set());
    router.refresh();
  }

  return (
    <div>
      {error && <p className="mb-3 text-sm text-red-600">{error}</p>}
      <div className="grid gap-4 md:grid-cols-[1fr_auto_1fr]">
        <div className="card rounded-2xl p-4">
          <div className="mb-2 flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-[var(--chalk)]">이번 시즌에 없는 문제 ({filteredAvailable.length})</h2>
            <button
              type="button"
              onClick={handleAddAll}
              disabled={filteredAvailable.length === 0 || loading}
              className="shrink-0 text-xs text-[var(--primary)] underline disabled:pointer-events-none disabled:opacity-40 disabled:no-underline"
            >
              전체 추가
            </button>
          </div>
          <input
            type="text"
            value={searchAvailable}
            onChange={(e) => setSearchAvailable(e.target.value)}
            placeholder="외벽·암벽구분·난이도·색상으로 검색"
            className="input-base mb-2 w-full"
          />
          <div className="max-h-96 overflow-y-auto rounded-lg border border-[var(--border)]">
            {filteredAvailable.map((r) => (
              <label
                key={r.id}
                className="flex cursor-pointer items-center gap-2 border-b border-[var(--border)] px-2 py-1.5 text-sm last:border-b-0 hover:bg-[var(--surface-muted)]"
              >
                <input
                  type="checkbox"
                  checked={checkedAvailable.has(r.id)}
                  onChange={() => toggle(checkedAvailable, setCheckedAvailable, r.id)}
                />
                <span className="text-[var(--chalk)]">{labelFor(r)}</span>
              </label>
            ))}
            {filteredAvailable.length === 0 && (
              <p className="px-2 py-3 text-sm text-[var(--chalk-muted)]">추가할 수 있는 문제가 없습니다.</p>
            )}
          </div>
        </div>

        <div className="flex flex-row items-center justify-center gap-2 md:flex-col">
          <SubmitButton
            loading={loading}
            loadingLabel="..."
            type="button"
            onClick={handleAdd}
            disabled={checkedAvailable.size === 0}
            className="btn-primary disabled:pointer-events-none disabled:opacity-40"
          >
            추가 →
          </SubmitButton>
          <SubmitButton
            loading={loading}
            loadingLabel="..."
            type="button"
            onClick={handleRemove}
            disabled={checkedInSeason.size === 0}
            className="rounded-xl border border-red-300 px-4 py-2.5 text-sm font-medium text-red-600 transition hover:bg-red-50 disabled:pointer-events-none disabled:opacity-40 dark:border-red-800 dark:text-red-400 dark:hover:bg-red-950"
          >
            ← 제외
          </SubmitButton>
        </div>

        <div className="card rounded-2xl p-4">
          <div className="mb-2 flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-[var(--chalk)]">이번 시즌 문제 ({filteredInSeason.length})</h2>
            <button
              type="button"
              onClick={handleRemoveAll}
              disabled={filteredInSeason.length === 0 || loading}
              className="shrink-0 text-xs text-red-600 underline disabled:pointer-events-none disabled:opacity-40 disabled:no-underline dark:text-red-400"
            >
              전체 제외
            </button>
          </div>
          <input
            type="text"
            value={searchInSeason}
            onChange={(e) => setSearchInSeason(e.target.value)}
            placeholder="외벽·암벽구분·난이도·색상으로 검색"
            className="input-base mb-2 w-full"
          />
          <div className="max-h-96 overflow-y-auto rounded-lg border border-[var(--border)]">
            {filteredInSeason.map((item) => (
              <div
                key={item.pointId}
                className="flex items-center gap-2 border-b border-[var(--border)] px-2 py-1.5 text-sm last:border-b-0 hover:bg-[var(--surface-muted)]"
              >
                <input
                  type="checkbox"
                  checked={checkedInSeason.has(item.pointId)}
                  onChange={() => toggle(checkedInSeason, setCheckedInSeason, item.pointId)}
                />
                <span className="flex-1 text-[var(--chalk)]">{labelFor(item.route)}</span>
                <ScoreCell pointId={item.pointId} initialRankPoint={item.rankPoint} />
              </div>
            ))}
            {filteredInSeason.length === 0 && (
              <p className="px-2 py-3 text-sm text-[var(--chalk-muted)]">이 시즌에 등록된 문제가 없습니다.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function ScoreCell({ pointId, initialRankPoint }: { pointId: string; initialRankPoint: number }) {
  const router = useRouter();
  const [rankPoint, setRankPoint] = useState<number | "">(initialRankPoint);
  const [saving, setSaving] = useState(false);

  async function handleSave() {
    if (rankPoint === "") return;
    setSaving(true);
    const supabase = createClient();
    await supabase.from("outdoor_route_season_points").update({ rank_point: rankPoint }).eq("id", pointId);
    setSaving(false);
    router.refresh();
  }

  return (
    <div className="flex shrink-0 items-center gap-1">
      <input
        type="number"
        value={rankPoint === "" ? "" : rankPoint}
        onChange={(e) => {
          const v = e.target.value;
          setRankPoint(v === "" ? "" : (Number.isNaN(Number(v)) ? rankPoint : Number(v)));
        }}
        className="input-base w-16 py-1"
      />
      <button
        type="button"
        onClick={handleSave}
        disabled={saving}
        className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 py-1 text-xs font-medium text-[var(--chalk)] hover:bg-[var(--surface-muted)] disabled:opacity-50"
      >
        {saving ? "..." : "저장"}
      </button>
    </div>
  );
}
