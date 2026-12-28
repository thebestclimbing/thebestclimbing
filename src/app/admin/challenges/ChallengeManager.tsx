"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ChallengeBadge } from "@/components/gamification/ChallengeBadge";
import { BADGE_NAMES } from "@/lib/gamification/art";
import { CONDITION_LABELS, type ConditionType } from "@/lib/gamification/evaluate";
import { WALL_TYPE_LABELS } from "@/types/database";
import type { Challenge } from "@/types/database";
import { deleteChallenge, saveChallenge } from "./actions";

type RouteOption = { id: string; name: string; grade: string; archived: boolean };

type Draft = {
  id?: string;
  title: string;
  description: string;
  message: string;
  kind: string;
  badgeKey: string;
  publishMode: "draft" | "now" | "date";
  publishDate: string;
  condition: {
    type: ConditionType;
    count: string;
    attempts: string;
    remaining: string;
    gradeMin: string;
    gradeMax: string;
    wallTypes: string[];
    routeIds: string[];
  };
};

const GRADES = ["5.9", "10", "11", "12", "13"].flatMap((v) => ["a", "b", "c", "d"].map((d) => v + d));

const NUMBER_FIELDS: Record<ConditionType, { key: "count" | "attempts" | "remaining"; label: string }[]> = {
  routes_all: [],
  completed_routes: [{ key: "count", label: "코스 개수" }],
  tried_routes: [{ key: "count", label: "코스 개수" }],
  persistent: [{ key: "attempts", label: "도전 횟수" }],
  same_route_streak: [{ key: "count", label: "연속 횟수" }],
  wall_streak: [{ key: "count", label: "연속 횟수" }],
  near_miss: [{ key: "remaining", label: "남은 홀드 (이하)" }, { key: "count", label: "횟수" }],
  first_ascent: [{ key: "count", label: "코스 개수" }],
  attendance_month: [{ key: "count", label: "한 달 출석 횟수" }],
};
const HAS_GRADE: ConditionType[] = ["completed_routes", "same_route_streak"];
const HAS_WALL: ConditionType[] = ["completed_routes", "wall_streak"];

const kstDate = (iso: string) => new Date(iso).toLocaleDateString("en-CA", { timeZone: "Asia/Seoul" });

function toDraft(c?: Challenge): Draft {
  const cond = (c?.condition ?? { type: "completed_routes" }) as Record<string, unknown>;
  const text = (key: string, fallback: string) => (cond[key] == null ? fallback : String(cond[key]));
  const list = (key: string) => (Array.isArray(cond[key]) ? (cond[key] as string[]) : []);
  const live = !!c?.publish_at && new Date(c.publish_at) <= new Date();
  return {
    id: c?.id,
    title: c?.title ?? "",
    description: c?.description ?? "",
    message: c?.message ?? "",
    kind: c?.kind ?? "praise",
    badgeKey: c?.badge_key ?? "",
    publishMode: !c?.publish_at ? "draft" : live ? "now" : "date",
    publishDate: c?.publish_at && !live ? kstDate(c.publish_at) : "",
    condition: {
      type: cond.type as ConditionType,
      count: text("count", "5"),
      attempts: text("attempts", "7"),
      remaining: text("remaining", "3"),
      gradeMin: text("gradeMin", ""),
      gradeMax: text("gradeMax", ""),
      wallTypes: list("wallTypes"),
      routeIds: list("routeIds"),
    },
  };
}

function statusOf(c: Challenge) {
  if (!c.publish_at) return { text: "비공개", className: "bg-[var(--surface-muted)] text-[var(--chalk-muted)]" };
  if (new Date(c.publish_at) > new Date()) return { text: `${kstDate(c.publish_at)} 공개 예정`, className: "bg-amber-50 text-amber-700" };
  return { text: "공개 중", className: "bg-green-50 text-green-700" };
}

export default function ChallengeManager({ challenges, counts, routes }: { challenges: Challenge[]; counts: Record<string, number>; routes: RouteOption[] }) {
  const router = useRouter();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function run(action: () => Promise<{ ok: true } | { ok: false; error: string }>) {
    setBusy(true);
    setError("");
    const res = await action().catch(() => ({ ok: false as const, error: "연결이 끊겼습니다. 다시 시도해 주세요." }));
    setBusy(false);
    if (!res.ok) return setError(res.error);
    setDraft(null);
    router.refresh();
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!draft) return;
    const { type, wallTypes, routeIds, gradeMin, gradeMax } = draft.condition;
    const condition: Record<string, unknown> = { type };
    for (const f of NUMBER_FIELDS[type]) condition[f.key] = Number(draft.condition[f.key]);
    if (HAS_GRADE.includes(type)) Object.assign(condition, { gradeMin, gradeMax });
    if (HAS_WALL.includes(type)) condition.wallTypes = wallTypes;
    if (type === "routes_all") condition.routeIds = routeIds;
    const { publishMode, publishDate, id, title, description, message, kind, badgeKey } = draft;
    if (publishMode === "date" && !publishDate) return setError("공개일을 골라 주세요.");
    run(() => saveChallenge({ id, title, description, message, kind, badgeKey, condition, publish: publishMode === "date" ? publishDate : publishMode }));
  }

  return (
    <>
      {draft ? (
        <ChallengeForm
          draft={draft}
          setDraft={setDraft}
          routes={routes}
          locked={!!draft.id && (counts[draft.id] ?? 0) > 0}
          busy={busy}
          error={error}
          onSubmit={submit}
          onCancel={() => { setDraft(null); setError(""); }}
        />
      ) : (
        <>
          <button type="button" className="btn-primary" onClick={() => setDraft(toDraft())}>챌린지 추가</button>
          {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
        </>
      )}
      <ul className="mt-6 flex flex-col gap-2">
        {challenges.map((c) => {
          const status = statusOf(c);
          const count = counts[c.id] ?? 0;
          return (
            <li key={c.id} className="card flex flex-wrap items-center gap-4 rounded-2xl p-4">
              <ChallengeBadge badgeKey={c.badge_key} title="" className="w-12" />
              <div className="min-w-0 flex-1 basis-48">
                <p className="font-semibold text-[var(--chalk)]">
                  {c.title}
                  <span className={`ml-2 rounded-full px-2 py-0.5 text-xs font-medium ${status.className}`}>{status.text}</span>
                  {c.kind === "tease" && <span className="ml-1 rounded-full bg-purple-50 px-2 py-0.5 text-xs font-medium text-purple-700">놀림</span>}
                </p>
                <p className="mt-0.5 text-xs text-[var(--chalk-muted)]">{c.description || CONDITION_LABELS[c.condition.type]} · 받은 회원 {count}명</p>
              </div>
              <div className="flex gap-2 text-xs font-medium">
                <button type="button" disabled={busy} onClick={() => { setError(""); setDraft(toDraft(c)); window.scrollTo({ top: 0, behavior: "smooth" }); }} className="rounded-lg border border-[var(--border)] px-2.5 py-1.5 text-[var(--chalk)] hover:bg-[var(--surface-muted)]">수정</button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    if (confirm(count ? `이미 ${count}명이 받은 칭호입니다. 삭제하면 모두에게서 사라집니다. 삭제할까요?` : `"${c.title}" 챌린지를 삭제할까요?`)) run(() => deleteChallenge(c.id));
                  }}
                  className="rounded-lg border border-red-300 px-2.5 py-1.5 text-red-600 hover:bg-red-50"
                >
                  삭제
                </button>
              </div>
            </li>
          );
        })}
      </ul>
      {challenges.length === 0 && <p className="mt-4 text-sm text-[var(--chalk-muted)]">등록된 챌린지가 없습니다.</p>}
    </>
  );
}

function ChallengeForm({ draft, setDraft, routes, locked, busy, error, onSubmit, onCancel }: {
  draft: Draft;
  setDraft: (d: Draft) => void;
  routes: RouteOption[];
  locked: boolean;
  busy: boolean;
  error: string;
  onSubmit: (e: React.FormEvent) => void;
  onCancel: () => void;
}) {
  const [search, setSearch] = useState("");
  const set = (patch: Partial<Draft>) => setDraft({ ...draft, ...patch });
  const cond = draft.condition;
  const setCond = (patch: Partial<Draft["condition"]>) => set({ condition: { ...cond, ...patch } });
  const toggle = (list: string[], v: string) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
  const label = "mb-1 block text-sm text-[var(--chalk-muted)]";
  const chip = (on: boolean) => `rounded-full border px-3 py-1.5 text-sm ${on ? "border-[var(--primary)] bg-[var(--primary-muted)] text-[var(--chalk)]" : "border-[var(--border)] text-[var(--chalk-muted)]"}`;
  const visibleRoutes = routes.filter((r) => cond.routeIds.includes(r.id) || (!r.archived && r.name.toLowerCase().includes(search.trim().toLowerCase())));

  return (
    <form onSubmit={onSubmit} className="card rounded-2xl p-6">
      <h2 className="mb-4 text-lg font-semibold text-[var(--chalk)]">{draft.id ? "챌린지 수정" : "새 챌린지"}</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <label><span className={label}>칭호 *</span><input className="input-base" value={draft.title} maxLength={20} required onChange={(e) => set({ title: e.target.value })} placeholder="예: 분식 마스터" /></label>
        <label><span className={label}>종류</span>
          <select className="input-base" value={draft.kind} onChange={(e) => set({ kind: e.target.value })}>
            <option value="praise">칭찬</option>
            <option value="tease">놀림</option>
          </select>
        </label>
        <label><span className={label}>조건 설명 (회원에게 보임)</span><input className="input-base" value={draft.description} maxLength={100} onChange={(e) => set({ description: e.target.value })} placeholder="예: 분식 코스 5개 모두 완등" /></label>
        <label><span className={label}>달성 문구</span><input className="input-base" value={draft.message} maxLength={100} onChange={(e) => set({ message: e.target.value })} placeholder="예: 오늘 저녁은 분식이다" /></label>
        <div className="flex items-end gap-2">
          <label className="flex-1"><span className={label}>배지 그림</span>
            <select className="input-base" value={draft.badgeKey} onChange={(e) => set({ badgeKey: e.target.value })}>
              <option value="">글자 배지 (칭호 첫 글자)</option>
              {Object.entries(BADGE_NAMES).map(([key, name]) => <option key={key} value={key}>{name}</option>)}
            </select>
          </label>
          <ChallengeBadge badgeKey={draft.badgeKey || null} title={draft.title || "?"} className="w-11" />
        </div>
        <div>
          <label><span className={label}>공개</span>
            <select className="input-base" value={draft.publishMode} onChange={(e) => set({ publishMode: e.target.value as Draft["publishMode"] })}>
              <option value="draft">비공개</option>
              <option value="now">공개</option>
              <option value="date">날짜 예약</option>
            </select>
          </label>
          {draft.publishMode === "date" && <input type="date" aria-label="공개일" className="input-base mt-2" value={draft.publishDate} onChange={(e) => set({ publishDate: e.target.value })} />}
        </div>
      </div>

      <fieldset disabled={locked} className="mt-5 border-t border-[var(--border)] pt-4 disabled:opacity-60">
        <legend className="sr-only">조건</legend>
        {locked && <p className="mb-3 text-sm text-amber-700">이미 받은 회원이 있어 조건은 바꿀 수 없습니다. 문구와 공개 여부만 고칠 수 있습니다.</p>}
        <div className="grid gap-4 sm:grid-cols-2">
          <label><span className={label}>조건 유형</span>
            <select className="input-base" value={cond.type} onChange={(e) => setCond({ type: e.target.value as ConditionType })}>
              {Object.entries(CONDITION_LABELS).map(([type, text]) => <option key={type} value={type}>{text}</option>)}
            </select>
          </label>
          {NUMBER_FIELDS[cond.type].map((f) => (
            <label key={f.key}><span className={label}>{f.label}</span><input type="number" min={1} required className="input-base" value={cond[f.key]} onChange={(e) => setCond({ [f.key]: e.target.value })} /></label>
          ))}
          {HAS_GRADE.includes(cond.type) && (["gradeMin", "gradeMax"] as const).map((key) => (
            <label key={key}><span className={label}>{key === "gradeMin" ? "최소 난이도" : "최대 난이도"}</span>
              <select className="input-base" value={cond[key]} onChange={(e) => setCond({ [key]: e.target.value })}>
                <option value="">제한 없음</option>
                {GRADES.map((g) => <option key={g} value={g}>{g}</option>)}
              </select>
            </label>
          ))}
        </div>
        {HAS_WALL.includes(cond.type) && (
          <div className="mt-4">
            <p className={label}>벽 {cond.type === "completed_routes" && "(고르지 않으면 모든 벽)"}</p>
            <div className="flex flex-wrap gap-2">
              {Object.entries(WALL_TYPE_LABELS).map(([key, name]) => (
                <button key={key} type="button" aria-pressed={cond.wallTypes.includes(key)} className={chip(cond.wallTypes.includes(key))} onClick={() => setCond({ wallTypes: toggle(cond.wallTypes, key) })}>{name}</button>
              ))}
            </div>
          </div>
        )}
        {cond.type === "routes_all" && (
          <div className="mt-4">
            <p className={label}>코스 ({cond.routeIds.length}개 선택)</p>
            <input type="search" aria-label="코스 검색" className="input-base mb-2" placeholder="코스 이름 검색" value={search} onChange={(e) => setSearch(e.target.value)} />
            <div className="flex max-h-56 flex-wrap gap-2 overflow-y-auto">
              {visibleRoutes.map((r) => (
                <button key={r.id} type="button" aria-pressed={cond.routeIds.includes(r.id)} className={chip(cond.routeIds.includes(r.id))} onClick={() => setCond({ routeIds: toggle(cond.routeIds, r.id) })}>{r.name} {r.grade}</button>
              ))}
            </div>
          </div>
        )}
      </fieldset>
      {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
      <div className="mt-5 flex gap-2">
        <button type="submit" className="btn-primary disabled:opacity-50" disabled={busy}>{busy ? "저장 중..." : "저장"}</button>
        <button type="button" className="btn-outline" onClick={onCancel}>취소</button>
      </div>
    </form>
  );
}
