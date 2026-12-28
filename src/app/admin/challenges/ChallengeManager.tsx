"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ChallengeBadge } from "@/components/gamification/ChallengeBadge";
import { BADGE_NAMES } from "@/lib/gamification/art";
import { CONDITION_LABELS, type ConditionType } from "@/lib/gamification/evaluate";
import { WALL_TYPE_LABELS } from "@/types/database";
import type { Challenge } from "@/types/database";
import { button, card, chip, EmptyNote, field, fieldLabel, Select, Tag } from "@/components/ui/kit";
import { AdminFrame } from "../AdminFrame";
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
  if (!c.publish_at) return { text: "비공개", live: false };
  if (new Date(c.publish_at) > new Date()) return { text: `${kstDate(c.publish_at)} 공개 예정`, live: false };
  return { text: "공개 중", live: true };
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

  if (draft) {
    return (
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
    );
  }

  const open = (c?: Challenge) => { setError(""); setDraft(toDraft(c)); window.scrollTo({ top: 0 }); };
  const small = "rounded-lg border bg-white px-2.5 py-1.5 text-xs font-medium disabled:opacity-50";
  return (
    <AdminFrame current="challenges">
      <div className="flex items-center justify-between gap-4">
        <h1 className="font-display text-[28px] text-[var(--chalk)]">챌린지 {challenges.length}개</h1>
        <button type="button" className={`${button.primary} w-auto! px-6`} onClick={() => open()}>챌린지 등록</button>
      </div>
      <p className="mb-4 mt-2 text-[13px] text-[var(--chalk-muted)]">공개하면 회원이 다음에 접속할 때 지난 기록까지 포함해 판정하고 칭호를 줍니다.</p>
      {error && <p role="alert" className="mb-3 text-[13px] text-[#d63b40]">{error}</p>}
      {challenges.length === 0 ? <EmptyNote>등록된 챌린지가 없어요</EmptyNote> : (
        <ul className={`${card} divide-y divide-[#e3e9e5] px-[18px] py-2 md:px-[22px]`}>
          {challenges.map((c) => {
            const status = statusOf(c);
            const count = counts[c.id] ?? 0;
            return (
              <li key={c.id} className="flex flex-wrap items-center gap-3 py-3">
                <ChallengeBadge badgeKey={c.badge_key} title={c.title} className="w-12" />
                <div className="min-w-0 flex-1 basis-48">
                  <p className="flex flex-wrap items-center gap-1.5 text-[15px] font-semibold text-[var(--chalk)]">{c.title}<Tag muted={!status.live}>{status.text}</Tag>{c.kind === "tease" && <Tag muted>놀림</Tag>}</p>
                  <p className="mt-0.5 text-[13px] text-[var(--chalk-muted)]">{c.description || CONDITION_LABELS[c.condition.type]} · 받은 회원 {count}명</p>
                </div>
                <div className="flex gap-2">
                  <button type="button" disabled={busy} onClick={() => open(c)} className={`${small} border-[var(--border)] text-[var(--chalk)] hover:bg-[var(--primary-muted)]`}>수정</button>
                  <button type="button" disabled={busy} className={`${small} border-red-300 text-[#d63b40] hover:bg-red-50`}
                    onClick={() => {
                      if (confirm(count ? `이미 ${count}명이 받은 칭호입니다. 삭제하면 모두에게서 사라집니다. 삭제할까요?` : `"${c.title}" 챌린지를 삭제할까요?`)) run(() => deleteChallenge(c.id));
                    }}>삭제</button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </AdminFrame>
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
  const pick = (on: boolean) => `${chip(on)} ${on ? "" : "bg-[#eef1ef]!"}`;
  const visibleRoutes = routes.filter((r) => cond.routeIds.includes(r.id) || (!r.archived && r.name.toLowerCase().includes(search.trim().toLowerCase())));

  const names = routes.filter((r) => cond.routeIds.includes(r.id)).map((r) => r.name);

  const preview = (
    <aside aria-label="배지 미리보기" className="flex flex-col items-center gap-5 lg:pt-2">
      <ChallengeBadge badgeKey={draft.badgeKey || null} title={draft.title || "?"} className="w-[200px] lg:w-[300px]" />
      <label className="block w-full"><span className={fieldLabel}>배지 그림</span>
        <Select value={draft.badgeKey} onChange={(e) => set({ badgeKey: e.target.value })}>
          <option value="">글자 배지 (칭호 첫 글자)</option>
          {Object.entries(BADGE_NAMES).map(([key, name]) => <option key={key} value={key}>{name}</option>)}
        </Select>
      </label>
    </aside>
  );

  return (
    <AdminFrame current="challenges" side={preview}>
      <h1 className="mb-4 font-display text-[28px] leading-9 text-[var(--chalk)]">{draft.id ? "챌린지 수정" : "챌린지 등록"}</h1>
      <form onSubmit={onSubmit} className="flex flex-col gap-4 md:gap-3">
        <label className="block"><span className={fieldLabel}>칭호</span><input className={field} value={draft.title} maxLength={20} required onChange={(e) => set({ title: e.target.value })} placeholder="분식 마스터" /></label>
        <div className={`${card} flex flex-col gap-4 p-[18px] md:p-[22px]`}>
          {locked && <p className="text-[13px] text-[#9a6b00]">이미 받은 회원이 있어 조건은 바꿀 수 없습니다. 문구와 공개일만 고칠 수 있습니다.</p>}
          <fieldset disabled={locked} className="flex flex-col gap-4 disabled:opacity-60">
            <legend className="sr-only">조건</legend>
            <div className="grid gap-x-2.5 gap-y-4 sm:grid-cols-2">
              <label className="block min-w-0"><span className={fieldLabel}>조건</span>
                <Select value={cond.type} onChange={(e) => setCond({ type: e.target.value as ConditionType })}>
                  {Object.entries(CONDITION_LABELS).map(([type, text]) => <option key={type} value={type}>{text}</option>)}
                </Select>
              </label>
              {cond.type === "routes_all" && (
                <div className="min-w-0"><span className={fieldLabel}>기준</span><p className={`${field} h-auto! min-h-[52px] py-3.5 leading-[22px]`}>{names.length ? names.join(", ") : <span className="text-[#8b9891]">아래에서 코스를 골라 주세요</span>}</p></div>
              )}
              {NUMBER_FIELDS[cond.type].map((f) => (
                <label key={f.key} className="block min-w-0"><span className={fieldLabel}>기준: {f.label}</span><input type="number" min={1} required className={field} value={cond[f.key]} onChange={(e) => setCond({ [f.key]: e.target.value })} /></label>
              ))}
              {HAS_GRADE.includes(cond.type) && (["gradeMin", "gradeMax"] as const).map((key) => (
                <label key={key} className="block min-w-0"><span className={fieldLabel}>{key === "gradeMin" ? "최소 난이도" : "최대 난이도"}</span>
                  <Select value={cond[key]} onChange={(e) => setCond({ [key]: e.target.value })}>
                    <option value="">제한 없음</option>
                    {GRADES.map((g) => <option key={g} value={g}>{g}</option>)}
                  </Select>
                </label>
              ))}
            </div>
            {HAS_WALL.includes(cond.type) && (
              <div>
                <p className={fieldLabel}>벽 {cond.type === "completed_routes" && "(고르지 않으면 모든 벽)"}</p>
                <div className="flex flex-wrap gap-2">
                  {Object.entries(WALL_TYPE_LABELS).map(([key, name]) => (
                    <button key={key} type="button" aria-pressed={cond.wallTypes.includes(key)} className={pick(cond.wallTypes.includes(key))} onClick={() => setCond({ wallTypes: toggle(cond.wallTypes, key) })}>{name}</button>
                  ))}
                </div>
              </div>
            )}
            {cond.type === "routes_all" && (
              <div>
                <input type="search" aria-label="코스 검색" className={`${field} mb-2.5`} placeholder="코스 이름으로 찾기" value={search} onChange={(e) => setSearch(e.target.value)} />
                <div className="flex max-h-56 flex-wrap gap-2 overflow-y-auto">
                  {visibleRoutes.map((r) => (
                    <button key={r.id} type="button" aria-pressed={cond.routeIds.includes(r.id)} className={pick(cond.routeIds.includes(r.id))} onClick={() => setCond({ routeIds: toggle(cond.routeIds, r.id) })}>{r.name} {r.grade}</button>
                  ))}
                </div>
              </div>
            )}
          </fieldset>
          <label className="block"><span className={fieldLabel}>조건 설명 (회원에게 보임)</span><input className={field} value={draft.description} maxLength={100} onChange={(e) => set({ description: e.target.value })} placeholder="분식 코스 5개 모두 완등" /></label>
          <label className="block"><span className={fieldLabel}>달성 문구</span><input className={field} value={draft.message} maxLength={100} onChange={(e) => set({ message: e.target.value })} placeholder="오늘 저녁은 분식이다" /></label>
          <div className="grid grid-cols-2 gap-2.5">
            <label className="block min-w-0"><span className={fieldLabel}>종류</span>
              <Select value={draft.kind} onChange={(e) => set({ kind: e.target.value })}><option value="praise">칭찬</option><option value="tease">놀림</option></Select>
            </label>
            <label className="block min-w-0"><span className={fieldLabel}>공개일</span>
              <Select value={draft.publishMode} onChange={(e) => set({ publishMode: e.target.value as Draft["publishMode"] })}><option value="now">바로</option><option value="date">날짜 고르기</option><option value="draft">비공개</option></Select>
            </label>
            {draft.publishMode === "date" && <input type="date" aria-label="공개할 날짜" className={`${field} col-start-2`} value={draft.publishDate} onChange={(e) => set({ publishDate: e.target.value })} />}
          </div>
        </div>
        {error && <p role="alert" className="text-[13px] text-[#d63b40]">{error}</p>}
        <button type="submit" className={button.primary} disabled={busy}>{busy ? "저장 중..." : "저장하기"}</button>
        <button type="button" className={button.ghost} disabled={busy} onClick={onCancel}>취소</button>
      </form>
    </AdminFrame>
  );
}
