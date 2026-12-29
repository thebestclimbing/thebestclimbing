"use client";

import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { button, card, ErrorText, field, smallButton } from "@/components/ui/kit";
import { createClient } from "@/lib/supabase/client";

export type SeasonRoute = { id: string; label: string; rankPoint: number };
type Table = "route_season_points" | "outdoor_route_season_points";

const checkbox = "h-5 w-5 shrink-0 accent-[var(--primary)]";

function matching<T extends { label: string }>(items: T[], search: string) {
  const q = search.trim().toLowerCase();
  return q ? items.filter((i) => i.label.toLowerCase().includes(q)) : items;
}

function toggled(set: Set<string>, id: string) {
  const next = new Set(set);
  if (!next.delete(id)) next.add(id);
  return next;
}

/** 시즌에 넣을 문제를 고르고, 넣은 문제의 점수를 정한다. */
export default function SeasonRoutes({ table, seasonId, available, inSeason, computed = false, searchHint }: {
  table: Table;
  seasonId: string;
  available: SeasonRoute[];
  /** id는 시즌 점수 행의 id */
  inSeason: SeasonRoute[];
  /** 점수가 계산식으로 정해져 직접 고칠 수 없는 시즌 */
  computed?: boolean;
  searchHint: string;
}) {
  const router = useRouter();
  const [toAdd, setToAdd] = useState<Set<string>>(new Set());
  const [toRemove, setToRemove] = useState<Set<string>>(new Set());
  const [searchOut, setSearchOut] = useState("");
  const [searchIn, setSearchIn] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const outside = matching(available, searchOut);
  const inside = matching(inSeason, searchIn);

  async function add(routes: SeasonRoute[]) {
    setError("");
    setBusy(true);
    const { error: err } = await createClient().from(table).insert(routes.map((r) => ({ route_id: r.id, season_id: seasonId, rank_point: r.rankPoint })));
    setBusy(false);
    if (err) return setError(err.message);
    setToAdd(new Set());
    router.refresh();
  }

  async function remove(ids: string[]) {
    setError("");
    setBusy(true);
    const { error: err } = await createClient().from(table).delete().in("id", ids);
    setBusy(false);
    if (err) return setError(err.message);
    setToRemove(new Set());
    router.refresh();
  }

  return (
    <>
      <ErrorText>{error}</ErrorText>
      <div className="grid gap-4 md:grid-cols-2 md:items-start">
        <Panel title="시즌에 없는 문제" count={outside.length} search={searchOut} onSearch={setSearchOut} hint={searchHint} empty="추가할 수 있는 문제가 없어요"
          all={<button type="button" disabled={busy || !outside.length} onClick={() => add(outside)} className={smallButton.soft}>전체 추가</button>}
          action={<button type="button" disabled={busy || !toAdd.size} onClick={() => add(available.filter((r) => toAdd.has(r.id)))} className={button.primary}>{toAdd.size ? `${toAdd.size}개 추가` : "추가할 문제를 골라 주세요"}</button>}>
          {outside.map((r) => (
            <li key={r.id}>
              <label className="flex min-h-[48px] cursor-pointer items-center gap-3 py-2 text-[14px] text-[var(--chalk)]">
                <input type="checkbox" checked={toAdd.has(r.id)} onChange={() => setToAdd(toggled(toAdd, r.id))} className={checkbox} /><span className="min-w-0 flex-1">{r.label}</span>{computed && <span className="shrink-0 text-[var(--chalk-muted)]">{r.rankPoint}점</span>}
              </label>
            </li>
          ))}
        </Panel>
        <Panel title="이번 시즌 문제" count={inside.length} search={searchIn} onSearch={setSearchIn} hint={searchHint} empty="이 시즌에 등록된 문제가 없어요"
          all={<button type="button" disabled={busy || !inside.length} onClick={() => remove(inside.map((r) => r.id))} className={smallButton.danger}>전체 제외</button>}
          action={<button type="button" disabled={busy || !toRemove.size} onClick={() => remove([...toRemove])} className={button.danger}>{toRemove.size ? `${toRemove.size}개 제외` : "제외할 문제를 골라 주세요"}</button>}>
          {inside.map((r) => (
            <li key={r.id} className="flex min-h-[56px] items-center gap-2 py-2">
              <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 text-[14px] text-[var(--chalk)]">
                <input type="checkbox" checked={toRemove.has(r.id)} onChange={() => setToRemove(toggled(toRemove, r.id))} className={checkbox} /><span className="min-w-0">{r.label}</span>
              </label>
              {computed ? <span className="shrink-0 text-[14px] font-semibold text-[var(--chalk)]">{r.rankPoint}점</span> : <Score table={table} route={r} />}
            </li>
          ))}
        </Panel>
      </div>
    </>
  );
}

function Panel({ title, count, search, onSearch, hint, all, action, empty, children }: {
  title: string; count: number; search: string; onSearch: (v: string) => void; hint: string; all: ReactNode; action: ReactNode; empty: string; children: ReactNode;
}) {
  return (
    <section className={`${card} min-w-0 p-[18px] md:p-[22px]`}>
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="text-[16px] font-semibold text-[var(--chalk)]">{title} {count}개</h2>{all}
      </div>
      <input type="search" aria-label={`${title} 검색`} value={search} onChange={(e) => onSearch(e.target.value)} placeholder={hint} className={field} />
      {count === 0 ? <p className="py-8 text-center text-[14px] text-[var(--chalk-muted)]">{empty}</p>
        : <ul className="my-2 max-h-[400px] divide-y divide-[#e3e9e5] overflow-y-auto overscroll-contain">{children}</ul>}
      {action}
    </section>
  );
}

function Score({ table, route }: { table: Table; route: SeasonRoute }) {
  const router = useRouter();
  const [point, setPoint] = useState(String(route.rankPoint));
  const [busy, setBusy] = useState(false);

  async function save() {
    if (point === "") return;
    setBusy(true);
    const { error } = await createClient().from(table).update({ rank_point: Number(point) }).eq("id", route.id);
    setBusy(false);
    if (error) return window.alert(error.message);
    router.refresh();
  }

  return (
    <div className="flex shrink-0 items-center gap-1.5">
      <input type="number" aria-label={`${route.label} 점수`} value={point} onChange={(e) => setPoint(e.target.value)} className="h-9 w-16 rounded-xl border border-[#d9e0dc] bg-white px-2 text-center text-[14px] text-[var(--chalk)] outline-none focus:border-[var(--primary)]" />
      <button type="button" onClick={save} disabled={busy || point === ""} className={smallButton.soft}>저장</button>
    </div>
  );
}
