# 랭크 시즌제 2-2: 관리자 암벽문제관리 화면 시즌화 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `/admin/routes`, `/admin/outdoor-routes`를 시즌 기반 화면으로 바꾼다. 점수는 `route_season_points`/`outdoor_route_season_points`로만 입력/수정하고, 문제 자체(`routes`/`outdoor_routes`)는 시즌과 무관하게 유지된다. 마지막에 더 이상 쓰이지 않는 `rank_point` 컬럼을 제거한다.

**Architecture:** 서버 컴포넌트(목록 페이지)가 선택된 시즌의 점수 목록을 조회하고, 클라이언트 컴포넌트들(기존 패턴과 동일 — 브라우저 Supabase client 직접 호출 + RLS)이 CRUD를 수행한다. 완전삭제는 FK 제약(`ON DELETE RESTRICT`)이 운동일지 보호를 담당한다.

**Tech Stack:** Next.js 16 App Router, Supabase Postgres+RLS, Tailwind CSS v4. 자동화된 테스트 없음 — `npm run lint`/`npm run build` + 수동 시나리오로 검증.

---

## 사전 확인 사항

- 2-1(데이터 모델 마이그레이션) 완료됨: `route_season_points`/`outdoor_route_season_points` 테이블, `rank_seasons`에 indoor/outdoor 2026 상/하반기 존재. `routes.rank_point`/`outdoor_routes.rank_point`는 아직 존재 (이번 Task F에서 제거).
- `exercise_logs.route_id`/`outdoor_exercise_logs.outdoor_route_id`의 실제 FK 제약 이름은 `exercise_logs_route_id_fkey`/`outdoor_exercise_logs_outdoor_route_id_fkey`이고 현재 `ON DELETE CASCADE`다 (DB에서 직접 확인함).
- 다음 마이그레이션 번호는 `041` (최신: `040_route_season_points_and_log_season.sql`). 이번 2-2에서 만드는 마이그레이션은 Task A의 `041` 하나뿐이다.
- 모든 마이그레이션의 프로덕션 적용은 컨트롤러(메인 세션)가 사용자 확인 후 직접 수행한다. 서브에이전트는 마이그레이션 파일만 작성한다.
- **커밋 정책:** git add/commit은 사용자가 명시적으로 지시하기 전까지 수행하지 않는다.
- 현재 작업 브랜치: `feat/rank-season-phase2-data-model` (2-1에서 만듦, 아직 커밋 전 — 이번 2-2도 이 브랜치에서 이어간다. 새 브랜치를 만들지 않는다).

---

### Task A: `exercise_logs`/`outdoor_exercise_logs`의 FK를 RESTRICT로 변경

**Files:**
- Create: `supabase/migrations/041_route_logs_fk_restrict.sql`

- [ ] **Step 1: 마이그레이션 파일 작성**

```sql
-- 문제를 완전삭제할 때 운동일지(역대 모든 시즌 포함)까지 CASCADE로 같이 지워지는 걸 막는다.
-- 기존엔 ON DELETE CASCADE였음 (001_initial_schema.sql, 033_create_outdoor_exercise_logs.sql).
ALTER TABLE exercise_logs DROP CONSTRAINT exercise_logs_route_id_fkey;
ALTER TABLE exercise_logs ADD CONSTRAINT exercise_logs_route_id_fkey
  FOREIGN KEY (route_id) REFERENCES routes(id) ON DELETE RESTRICT;

ALTER TABLE outdoor_exercise_logs DROP CONSTRAINT outdoor_exercise_logs_outdoor_route_id_fkey;
ALTER TABLE outdoor_exercise_logs ADD CONSTRAINT outdoor_exercise_logs_outdoor_route_id_fkey
  FOREIGN KEY (outdoor_route_id) REFERENCES outdoor_routes(id) ON DELETE RESTRICT;
```

- [ ] **Step 2 (적용은 컨트롤러가 직접 수행):** 서브에이전트는 파일만 작성한다. DB 적용이나 `git add`/`git commit`은 하지 않는다.

## Context

이 작업은 "랭크 시즌제 2단계" 중 2-2(관리자 암벽문제관리 화면 시즌화)의 Task A다. 2-1에서 문제(`routes`/`outdoor_routes`)가 시즌을 넘어 계속 유지되는 구조로 바뀌었다. 그런데 기존 "문제 삭제" 버튼은 `ON DELETE CASCADE`로 걸린 FK 때문에, 문제를 지우면 그 문제를 완등했던 모든 회원의 운동일지 기록(역대 모든 시즌 포함)까지 같이 사라진다 — 시즌별 데이터 보존 요구사항과 충돌한다. 그래서 이 FK를 `ON DELETE RESTRICT`로 바꿔서, 운동일지가 하나라도 있는 문제는 완전삭제가 DB 레벨에서 거부되게 한다 (Task C/E에서 만들 "문제 완전삭제" 버튼이 이 제약에 의존한다).

Work from `/Users/han/thebestclimbing`. 현재 브랜치 `feat/rank-season-phase2-data-model`에서 작업한다 (이미 체크아웃되어 있을 것 — 아니면 `git checkout feat/rank-season-phase2-data-model`).

## Before You Begin

질문 있으면 지금 하라.

## Your Job

1. 위 SQL을 그대로 파일로 작성
2. 파일 내용 재확인
3. DB 적용 안 함, git add/commit 안 함
4. Self-review
5. 보고

## Report Format

- **Status:** DONE | DONE_WITH_CONCERNS | BLOCKED | NEEDS_CONTEXT
- 생성한 파일 경로, self-review findings, 우려사항

---

### Task B: `/admin/routes` 목록 페이지를 시즌 기반으로 재작성 (실내)

**Files:**
- Modify: `src/app/admin/routes/page.tsx`
- Modify: `src/app/admin/routes/RouteForm.tsx`
- Create: `src/app/admin/routes/AddExistingRouteForm.tsx`
- Create: `src/app/admin/routes/RouteScoreForm.tsx`
- Create: `src/app/admin/routes/RemoveFromSeasonButton.tsx`
- Delete: `src/app/admin/routes/RouteDeleteButton.tsx` (Task C에서 `RouteFullDeleteButton.tsx`로 대체됨 — 이 Task에서 목록 페이지가 더 이상 이 컴포넌트를 쓰지 않게 되므로, 파일 자체는 Task C에서 삭제한다. 이 Task에서는 import만 제거.)

- [ ] **Step 1: `src/app/admin/routes/RouteForm.tsx` 전체를 아래 내용으로 교체**

```tsx
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { SubmitButton } from "@/components/SubmitButton";
import {
  WALL_TYPE_LABELS,
  GRADE_VALUES,
  GRADE_DETAILS,
} from "@/types/database";
import type { WallType } from "@/types/database";

const WALL_TYPES: WallType[] = [
  "vertical",
  "slight_overhang",
  "overhang",
  "extreme_overhang",
];

export default function RouteForm({ seasonId }: { seasonId: string }) {
  const router = useRouter();
  const [wallType, setWallType] = useState<WallType>("vertical");
  const [gradeValue, setGradeValue] = useState<(typeof GRADE_VALUES)[number]>("10");
  const [gradeDetail, setGradeDetail] = useState<(typeof GRADE_DETAILS)[number]>("a");
  const [name, setName] = useState("");
  const [holdCount, setHoldCount] = useState(10);
  const [rankPoint, setRankPoint] = useState<number | "">("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) {
      setError("루트명을 입력해 주세요.");
      return;
    }
    if (rankPoint === "") {
      setError("랭크포인트를 입력해 주세요.");
      return;
    }
    setError("");
    setLoading(true);
    const supabase = createClient();
    const { data: inserted, error: routeErr } = await supabase
      .from("routes")
      .insert({
        wall_type: wallType,
        grade_value: gradeValue,
        grade_detail: gradeDetail,
        name: name.trim(),
        hold_count: holdCount,
      })
      .select("id")
      .single();
    if (routeErr || !inserted) {
      setLoading(false);
      setError(routeErr?.message ?? "문제 등록에 실패했습니다.");
      return;
    }
    const { error: pointErr } = await supabase.from("route_season_points").insert({
      route_id: inserted.id,
      season_id: seasonId,
      rank_point: rankPoint,
    });
    setLoading(false);
    if (pointErr) {
      setError(pointErr.message);
      return;
    }
    router.refresh();
    setName("");
    setHoldCount(10);
    setRankPoint("");
  }

  return (
    <form onSubmit={handleSubmit} className="card rounded-2xl p-6">
      <h2 className="mb-4 text-lg font-semibold text-[var(--chalk)]">새 문제 등록</h2>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label className="mb-1 block text-sm text-[var(--chalk-muted)]">암벽구분</label>
          <select value={wallType} onChange={(e) => setWallType(e.target.value as WallType)} className="input-base">
            {WALL_TYPES.map((w) => (
              <option key={w} value={w}>{WALL_TYPE_LABELS[w]}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-sm text-[var(--chalk-muted)]">난이도(숫자)</label>
          <select value={gradeValue} onChange={(e) => setGradeValue(e.target.value as (typeof GRADE_VALUES)[number])} className="input-base">
            {GRADE_VALUES.map((g) => (
              <option key={g} value={g}>{g}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-sm text-[var(--chalk-muted)]">난이도(상세)</label>
          <select value={gradeDetail} onChange={(e) => setGradeDetail(e.target.value as (typeof GRADE_DETAILS)[number])} className="input-base">
            {GRADE_DETAILS.map((d) => (
              <option key={d} value={d}>{d}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-sm text-[var(--chalk-muted)]">루트명 *</label>
          <input type="text" value={name} onChange={(e) => setName(e.target.value)} required className="input-base" />
        </div>
        <div>
          <label className="mb-1 block text-sm text-[var(--chalk-muted)]">홀드수</label>
          <input type="number" min={1} value={holdCount} onChange={(e) => setHoldCount(Number(e.target.value))} className="input-base" />
        </div>
        <div>
          <label className="mb-1 block text-sm text-[var(--chalk-muted)]">랭크포인트 *</label>
          <input
            type="number"
            required
            value={rankPoint === "" ? "" : rankPoint}
            onChange={(e) => {
              const v = e.target.value;
              setRankPoint(v === "" ? "" : (Number.isNaN(Number(v)) ? rankPoint : Number(v)));
            }}
            className="input-base"
          />
        </div>
      </div>
      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
      <div className="mt-4">
        <SubmitButton loading={loading} loadingLabel="추가 중..." className="btn-primary disabled:pointer-events-none">
          추가
        </SubmitButton>
      </div>
    </form>
  );
}
```

(변경점: `rank_point`를 더 이상 `routes`에 넣지 않고, insert 성공 후 반환된 `id`로 `route_season_points`에 2차 insert. `seasonId` prop 추가. 랭크포인트는 이제 필수 입력.)

- [ ] **Step 2: `src/app/admin/routes/RouteScoreForm.tsx` 새로 생성**

```tsx
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { SubmitButton } from "@/components/SubmitButton";

export default function RouteScoreForm({
  pointId,
  initialRankPoint,
}: {
  pointId: string;
  initialRankPoint: number;
}) {
  const router = useRouter();
  const [rankPoint, setRankPoint] = useState<number | "">(initialRankPoint);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSave() {
    if (rankPoint === "") {
      setError("점수를 입력해 주세요.");
      return;
    }
    setError("");
    setLoading(true);
    const supabase = createClient();
    const { error: err } = await supabase
      .from("route_season_points")
      .update({ rank_point: rankPoint })
      .eq("id", pointId);
    setLoading(false);
    if (err) {
      setError(err.message);
      return;
    }
    router.refresh();
  }

  return (
    <div className="flex items-center gap-1.5">
      <input
        type="number"
        value={rankPoint === "" ? "" : rankPoint}
        onChange={(e) => {
          const v = e.target.value;
          setRankPoint(v === "" ? "" : (Number.isNaN(Number(v)) ? rankPoint : Number(v)));
        }}
        className="input-base w-20"
      />
      <SubmitButton
        loading={loading}
        loadingLabel="..."
        type="button"
        onClick={handleSave}
        className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 py-1 text-xs font-medium text-[var(--chalk)] hover:bg-[var(--surface-muted)] disabled:pointer-events-none"
      >
        저장
      </SubmitButton>
      {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
    </div>
  );
}
```

- [ ] **Step 3: `src/app/admin/routes/RemoveFromSeasonButton.tsx` 새로 생성**

```tsx
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { LoadingSpinner } from "@/components/LoadingSpinner";

export default function RemoveFromSeasonButton({
  pointId,
  routeName,
}: {
  pointId: string;
  routeName: string;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function handleRemove() {
    if (!confirm(`"${routeName}"을(를) 이번 시즌에서 제외할까요?\n(문제 자체와 다른 시즌 기록은 그대로 유지됩니다)`)) return;
    setLoading(true);
    const supabase = createClient();
    await supabase.from("route_season_points").delete().eq("id", pointId);
    setLoading(false);
    router.refresh();
  }

  return (
    <button
      type="button"
      onClick={handleRemove}
      disabled={loading}
      className="inline-flex items-center gap-1.5 rounded-lg border border-red-300 px-2.5 py-1.5 text-xs font-medium text-red-600 transition hover:bg-red-50 disabled:opacity-50 disabled:pointer-events-none dark:border-red-800 dark:text-red-400 dark:hover:bg-red-950"
    >
      {loading ? (
        <>
          <LoadingSpinner size="sm" className="text-red-600 dark:text-red-400" />
          제외 중...
        </>
      ) : (
        "이번 시즌 제외"
      )}
    </button>
  );
}
```

- [ ] **Step 4: `src/app/admin/routes/AddExistingRouteForm.tsx` 새로 생성**

```tsx
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { SubmitButton } from "@/components/SubmitButton";
import { WALL_TYPE_LABELS, formatGrade } from "@/types/database";
import type { GradeDetail, GradeValue } from "@/types/database";

type RouteOption = {
  id: string;
  wall_type: string;
  grade_value: string;
  grade_detail: string;
  name: string;
  hold_count: number;
};

export default function AddExistingRouteForm({
  seasonId,
  availableRoutes,
}: {
  seasonId: string;
  availableRoutes: RouteOption[];
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState("");
  const [rankPoint, setRankPoint] = useState<number | "">("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  if (availableRoutes.length === 0) {
    return null;
  }

  const q = query.trim().toLowerCase();
  const filtered = q
    ? availableRoutes.filter((r) => r.name.toLowerCase().includes(q))
    : availableRoutes;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedId) {
      setError("추가할 문제를 선택해 주세요.");
      return;
    }
    if (rankPoint === "") {
      setError("랭크포인트를 입력해 주세요.");
      return;
    }
    setError("");
    setLoading(true);
    const supabase = createClient();
    const { error: err } = await supabase.from("route_season_points").insert({
      route_id: selectedId,
      season_id: seasonId,
      rank_point: rankPoint,
    });
    setLoading(false);
    if (err) {
      setError(err.message);
      return;
    }
    router.refresh();
    setQuery("");
    setSelectedId("");
    setRankPoint("");
  }

  return (
    <form onSubmit={handleSubmit} className="card rounded-2xl p-6">
      <h2 className="mb-4 text-lg font-semibold text-[var(--chalk)]">기존 문제를 이번 시즌에 추가</h2>
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="sm:col-span-2">
          <label className="mb-1 block text-sm text-[var(--chalk-muted)]">문제 검색</label>
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="루트명 검색"
            className="input-base mb-2"
          />
          <select
            value={selectedId}
            onChange={(e) => setSelectedId(e.target.value)}
            size={5}
            className="input-base h-auto"
          >
            {filtered.map((r) => {
              const wallLabel = WALL_TYPE_LABELS[r.wall_type as keyof typeof WALL_TYPE_LABELS] ?? r.wall_type;
              const grade = formatGrade(r.grade_value as GradeValue, r.grade_detail as GradeDetail);
              return (
                <option key={r.id} value={r.id}>
                  {wallLabel} {grade} {r.name}
                </option>
              );
            })}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-sm text-[var(--chalk-muted)]">랭크포인트 *</label>
          <input
            type="number"
            required
            value={rankPoint === "" ? "" : rankPoint}
            onChange={(e) => {
              const v = e.target.value;
              setRankPoint(v === "" ? "" : (Number.isNaN(Number(v)) ? rankPoint : Number(v)));
            }}
            className="input-base"
          />
        </div>
      </div>
      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
      <div className="mt-4">
        <SubmitButton loading={loading} loadingLabel="추가 중..." className="btn-primary disabled:pointer-events-none">
          이번 시즌에 추가
        </SubmitButton>
      </div>
    </form>
  );
}
```

- [ ] **Step 5: `src/app/admin/routes/page.tsx` 전체를 아래 내용으로 교체**

```tsx
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { WALL_TYPE_LABELS, formatGrade } from "@/types/database";
import type { GradeDetail, GradeValue, RankSeason } from "@/types/database";
import RouteForm from "./RouteForm";
import AddExistingRouteForm from "./AddExistingRouteForm";
import RouteScoreForm from "./RouteScoreForm";
import RemoveFromSeasonButton from "./RemoveFromSeasonButton";

export default async function AdminRoutesPage({
  searchParams,
}: {
  searchParams: Promise<{ season?: string }>;
}) {
  const { season: seasonParam } = await searchParams;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/admin/routes");

  const { data: myProfile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();
  if (myProfile?.role !== "admin") redirect("/");

  const { data: seasons, error: seasonsError } = await supabase
    .from("rank_seasons")
    .select("id, rank_type, year, half, start_month, end_month")
    .eq("rank_type", "indoor")
    .order("year", { ascending: false })
    .order("start_month", { ascending: false });

  if (seasonsError) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-8">
        <h1 className="mb-4 text-2xl font-bold">암벽문제관리</h1>
        <p className="text-red-600">{seasonsError.message}</p>
      </div>
    );
  }

  const seasonList = (seasons ?? []) as RankSeason[];
  if (seasonList.length === 0) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-8">
        <h1 className="mb-4 text-2xl font-bold text-[var(--chalk)]">암벽문제관리</h1>
        <p className="text-[var(--chalk-muted)]">
          등록된 시즌이 없습니다.{" "}
          <Link href="/admin/seasons" className="underline">시즌관리</Link>에서 먼저 시즌을 추가해주세요.
        </p>
      </div>
    );
  }

  const now = new Date();
  const todayYear = now.getFullYear();
  const todayMonth = now.getMonth() + 1;
  const activeSeason = seasonList.find(
    (s) => s.year === todayYear && todayMonth >= s.start_month && todayMonth <= s.end_month
  );
  const selectedSeasonId = seasonParam && seasonList.some((s) => s.id === seasonParam)
    ? seasonParam
    : (activeSeason?.id ?? seasonList[0].id);
  const selectedSeason = seasonList.find((s) => s.id === selectedSeasonId)!;

  const { data: points, error: pointsError } = await supabase
    .from("route_season_points")
    .select("id, rank_point, route:routes(id, wall_type, grade_value, grade_detail, name, hold_count)")
    .eq("season_id", selectedSeasonId);

  if (pointsError) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-8">
        <h1 className="mb-4 text-2xl font-bold">암벽문제관리</h1>
        <p className="text-red-600">{pointsError.message}</p>
      </div>
    );
  }

  type RouteJoined = { id: string; wall_type: string; grade_value: string; grade_detail: string; name: string; hold_count: number };
  const rows = (points ?? [])
    .map((p) => {
      const route = Array.isArray(p.route) ? p.route[0] : p.route;
      return route ? { pointId: p.id as string, rankPoint: p.rank_point as number, route: route as RouteJoined } : null;
    })
    .filter((r): r is { pointId: string; rankPoint: number; route: RouteJoined } => r !== null)
    .sort((a, b) => a.route.name.localeCompare(b.route.name));

  const inSeasonRouteIds = rows.map((r) => r.route.id);

  const { data: allRoutes } = await supabase
    .from("routes")
    .select("id, wall_type, grade_value, grade_detail, name, hold_count")
    .order("name");
  const availableRoutes = (allRoutes ?? []).filter((r) => !inSeasonRouteIds.includes(r.id));

  const seasonLabel = (s: RankSeason) => `${s.year}년 ${s.half === "spring" ? "상반기" : "하반기"} (${s.start_month}~${s.end_month}월)`;

  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <h1 className="mb-6 text-2xl font-bold text-[var(--chalk)]">암벽문제관리</h1>

      <form method="get" action="/admin/routes" className="mb-6 flex flex-wrap items-center gap-2">
        <label htmlFor="season-select" className="text-sm text-[var(--chalk-muted)]">시즌</label>
        <select id="season-select" name="season" defaultValue={selectedSeasonId} className="input-base w-auto">
          {seasonList.map((s) => (
            <option key={s.id} value={s.id}>
              {seasonLabel(s)}{activeSeason?.id === s.id ? " · 현재" : ""}
            </option>
          ))}
        </select>
        <button type="submit" className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-sm font-medium text-[var(--chalk)] hover:bg-[var(--surface-muted)]">
          보기
        </button>
      </form>

      <RouteForm seasonId={selectedSeasonId} />
      <div className="mt-6">
        <AddExistingRouteForm seasonId={selectedSeasonId} availableRoutes={availableRoutes} />
      </div>

      <div className="mt-8 overflow-x-auto rounded-2xl border border-[var(--border)] bg-[var(--surface)] overflow-hidden -mx-4 sm:mx-0">
        <table className="w-full min-w-[480px] text-left text-sm">
          <thead>
            <tr className="border-b border-[var(--border)]">
              <th className="p-1.5 sm:p-2 font-medium text-[var(--chalk)]">암벽구분</th>
              <th className="p-1.5 sm:p-2 font-medium text-[var(--chalk)]">난이도</th>
              <th className="p-1.5 sm:p-2 font-medium text-[var(--chalk)]">루트명</th>
              <th className="p-1.5 sm:p-2 font-medium text-[var(--chalk)]">홀드수</th>
              <th className="p-1.5 sm:p-2 font-medium text-[var(--chalk)]">랭크포인트 ({seasonLabel(selectedSeason)})</th>
              <th className="p-1.5 sm:p-2 font-medium text-[var(--chalk)]">작업</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const wallLabel = WALL_TYPE_LABELS[r.route.wall_type as keyof typeof WALL_TYPE_LABELS] ?? r.route.wall_type;
              const grade = formatGrade(r.route.grade_value as GradeValue, r.route.grade_detail as GradeDetail);
              return (
                <tr key={r.pointId} className="border-b border-[var(--border)]">
                  <td className="p-1.5 sm:p-2 text-[var(--chalk-muted)]">{wallLabel}</td>
                  <td className="p-1.5 sm:p-2 text-[var(--chalk-muted)]">{grade}</td>
                  <td className="p-1.5 sm:p-2 font-medium text-[var(--chalk)]">{r.route.name}</td>
                  <td className="p-1.5 sm:p-2 text-[var(--chalk-muted)]">{r.route.hold_count}</td>
                  <td className="p-1.5 sm:p-2">
                    <RouteScoreForm pointId={r.pointId} initialRankPoint={r.rankPoint} />
                  </td>
                  <td className="p-1.5 sm:p-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={`/admin/routes/${r.route.id}/edit`}
                        className="inline-flex rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--chalk)] transition hover:bg-[var(--surface-muted)]"
                      >
                        수정
                      </Link>
                      <RemoveFromSeasonButton pointId={r.pointId} routeName={r.route.name} />
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {rows.length === 0 && (
        <p className="mt-4 text-[var(--chalk-muted)]">이 시즌에 등록된 문제가 없습니다.</p>
      )}
      <p className="mt-6">
        <Link href="/admin" className="text-sm text-[var(--chalk-muted)] underline hover:text-[var(--chalk)]">
          관리자 홈
        </Link>
      </p>
    </div>
  );
}
```

- [ ] **Step 6: 검증**

Run: `npm run lint`
Expected: 기존 경고(`events/[id]/page.tsx`의 `isDone`) 외 에러 없음.

Run: `npm run build`
Expected: 빌드 성공. (`src/app/admin/routes/[id]/edit/page.tsx`는 아직 Task C 전이라 옛날 `RouteEditForm`을 그대로 쓰고 있어서 영향 없어야 한다 — 만약 이 Task만으로 빌드가 깨지면 보고하되 원인을 먼저 파악할 것. `RouteDeleteButton.tsx`는 이 Task에서 더 이상 import되지 않지만 파일 자체는 아직 존재해도 빌드에 영향 없다 — 삭제는 Task C에서.)

- [ ] **Step 7: 파일만 작성/수정한다. git add/commit 하지 않는다.**

## Context

이 Task는 2-2의 핵심 작업이다. `/admin/routes` 목록 페이지를 "선택된 시즌에 점수가 있는 문제만 보여주는" 화면으로 바꾼다. 시즌 선택은 쿼리 파라미터(`?season=<id>`)로 하고, 기본값은 오늘 날짜 기준 현재 활성 시즌이다 (이 계산 로직은 1단계 `/admin/seasons` 페이지의 `isActive` 로직과 동일한 방식 — `src/app/admin/seasons/page.tsx` 참고).

`route_season_points`는 2-1에서 만들어졌고(`supabase/migrations/040_route_season_points_and_log_season.sql`), `src/types/database.ts`에 `RouteSeasonPoint` 타입과 `route_season_points` 테이블 매핑도 이미 있다. RLS는 SELECT 전체 허용, INSERT/UPDATE/DELETE는 admin만 허용이라 기존 `createClient()` 브라우저 클라이언트 패턴을 그대로 쓰면 된다 (API 라우트 불필요 — 이 코드베이스의 기존 admin CRUD 관례, `OutdoorRouteForm.tsx` 참고).

새로 만드는 컴포넌트 4개는 각각 역할이 명확히 분리된다:
- `RouteScoreForm`: 한 행의 점수만 수정 (인라인)
- `RemoveFromSeasonButton`: 해당 시즌에서만 제외 (route_season_points row 삭제, routes/다른 시즌엔 영향 없음)
- `AddExistingRouteForm`: 이번 시즌에 없는 기존 문제를 검색해서 점수와 함께 추가 (routes row는 새로 안 만듦)
- `RouteForm`(수정됨): 완전히 새 문제를 등록 — routes insert 성공 후 반환된 id로 route_season_points insert

**이 Task에서 하지 않는 것(다음 Task로 분리):** `/admin/routes/[id]/edit`(문제 속성 수정), 완전삭제 버튼, `RouteDeleteButton.tsx` 파일 삭제 — 전부 Task C에서 한다. 이 Task는 목록 페이지만 다룬다.

Work from `/Users/han/thebestclimbing`. 현재 브랜치 `feat/rank-season-phase2-data-model`에서 작업한다.

## Before You Begin

질문 있으면 지금 하라.

## Your Job

1. 위 5단계(Step 1~5)를 정확히 수행
2. `npm run lint`, `npm run build` 실행 — 둘 다 통과해야 함
3. git add/commit 안 함
4. Self-review
5. 보고

## Report Format

- **Status:** DONE | DONE_WITH_CONCERNS | BLOCKED | NEEDS_CONTEXT
- lint/build 결과, 변경/생성한 파일 목록, self-review findings, 우려사항

---

### Task C: `/admin/routes/[id]/edit` 단순화 + 완전삭제 버튼 (실내)

**Files:**
- Modify: `src/app/admin/routes/RouteEditForm.tsx`
- Modify: `src/app/admin/routes/[id]/edit/page.tsx`
- Create: `src/app/admin/routes/RouteFullDeleteButton.tsx`
- Delete: `src/app/admin/routes/RouteDeleteButton.tsx`

- [ ] **Step 1: `src/app/admin/routes/RouteEditForm.tsx` 전체를 아래 내용으로 교체** (점수 입력란 제거)

```tsx
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { SubmitButton } from "@/components/SubmitButton";
import {
  WALL_TYPE_LABELS,
  GRADE_VALUES,
  GRADE_DETAILS,
} from "@/types/database";
import type { WallType } from "@/types/database";

const WALL_TYPES: WallType[] = [
  "vertical",
  "slight_overhang",
  "overhang",
  "extreme_overhang",
];

type RouteInitial = {
  id: string;
  wall_type: string;
  grade_value: string;
  grade_detail: string;
  name: string;
  hold_count: number;
};

export default function RouteEditForm({ route }: { route: RouteInitial }) {
  const router = useRouter();
  const [wallType, setWallType] = useState<WallType>(route.wall_type as WallType);
  const [gradeValue, setGradeValue] = useState<(typeof GRADE_VALUES)[number]>(
    route.grade_value as (typeof GRADE_VALUES)[number]
  );
  const [gradeDetail, setGradeDetail] = useState<(typeof GRADE_DETAILS)[number]>(
    route.grade_detail as (typeof GRADE_DETAILS)[number]
  );
  const [name, setName] = useState(route.name);
  const [holdCount, setHoldCount] = useState(route.hold_count);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) {
      setError("루트명을 입력해 주세요.");
      return;
    }
    setError("");
    setLoading(true);
    const supabase = createClient();
    const { error: err } = await supabase
      .from("routes")
      .update({
        wall_type: wallType,
        grade_value: gradeValue,
        grade_detail: gradeDetail,
        name: name.trim(),
        hold_count: holdCount,
      })
      .eq("id", route.id);
    setLoading(false);
    if (err) {
      setError(err.message);
      return;
    }
    router.push("/admin/routes");
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit} className="card rounded-2xl p-6">
      <h2 className="mb-4 text-lg font-semibold text-[var(--chalk)]">루트 수정</h2>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label className="mb-1 block text-sm text-[var(--chalk-muted)]">암벽구분</label>
          <select value={wallType} onChange={(e) => setWallType(e.target.value as WallType)} className="input-base">
            {WALL_TYPES.map((w) => (
              <option key={w} value={w}>{WALL_TYPE_LABELS[w]}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-sm text-[var(--chalk-muted)]">난이도(숫자)</label>
          <select value={gradeValue} onChange={(e) => setGradeValue(e.target.value as (typeof GRADE_VALUES)[number])} className="input-base">
            {GRADE_VALUES.map((g) => (
              <option key={g} value={g}>{g}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-sm text-[var(--chalk-muted)]">난이도(상세)</label>
          <select value={gradeDetail} onChange={(e) => setGradeDetail(e.target.value as (typeof GRADE_DETAILS)[number])} className="input-base">
            {GRADE_DETAILS.map((d) => (
              <option key={d} value={d}>{d}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-sm text-[var(--chalk-muted)]">루트명 *</label>
          <input type="text" value={name} onChange={(e) => setName(e.target.value)} required className="input-base" />
        </div>
        <div>
          <label className="mb-1 block text-sm text-[var(--chalk-muted)]">홀드수</label>
          <input type="number" min={1} value={holdCount} onChange={(e) => setHoldCount(Number(e.target.value))} className="input-base" />
        </div>
      </div>
      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
      <div className="mt-4 flex gap-2">
        <Link
          href="/admin/routes"
          className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-4 py-2.5 text-sm font-medium text-[var(--chalk)] transition hover:bg-[var(--surface)]"
        >
          목록
        </Link>
        <SubmitButton loading={loading} loadingLabel="저장 중..." className="btn-primary disabled:pointer-events-none">
          저장
        </SubmitButton>
      </div>
    </form>
  );
}
```

- [ ] **Step 2: `src/app/admin/routes/RouteFullDeleteButton.tsx` 새로 생성**

```tsx
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { LoadingSpinner } from "@/components/LoadingSpinner";

export default function RouteFullDeleteButton({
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
    if (!confirm(`"${routeName}"을(를) 완전삭제할까요?\n이 문제와 관련된 모든 시즌의 점수 기록이 영구 삭제되며 되돌릴 수 없습니다.`)) return;
    setError("");
    setLoading(true);
    const supabase = createClient();
    const { error: err } = await supabase.from("routes").delete().eq("id", routeId);
    setLoading(false);
    if (err) {
      setError(
        err.code === "23503"
          ? "운동일지 기록이 있어 삭제할 수 없습니다. '이번 시즌 제외'를 사용하세요."
          : err.message
      );
      return;
    }
    router.push("/admin/routes");
    router.refresh();
  }

  return (
    <div>
      <button
        type="button"
        onClick={handleDelete}
        disabled={loading}
        className="inline-flex items-center gap-1.5 rounded-lg border border-red-300 px-3 py-2 text-sm font-medium text-red-600 transition hover:bg-red-50 disabled:opacity-50 disabled:pointer-events-none dark:border-red-800 dark:text-red-400 dark:hover:bg-red-950"
      >
        {loading ? (
          <>
            <LoadingSpinner size="sm" className="text-red-600 dark:text-red-400" />
            삭제 중...
          </>
        ) : (
          "문제 완전삭제"
        )}
      </button>
      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
    </div>
  );
}
```

(`err.code === "23503"`는 Postgres의 `foreign_key_violation` 에러 코드 — Supabase JS client가 PostgREST 에러를 그대로 전달하며 `code` 필드에 이 값이 담긴다.)

- [ ] **Step 3: `src/app/admin/routes/[id]/edit/page.tsx` 전체를 아래 내용으로 교체**

```tsx
import Link from "next/link";
import { redirect, notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import RouteEditForm from "../../RouteEditForm";
import RouteFullDeleteButton from "../../RouteFullDeleteButton";

export default async function AdminRouteEditPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/admin/routes/" + id + "/edit");

  const { data: myProfile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();
  if (myProfile?.role !== "admin") redirect("/");

  const { data: route, error } = await supabase
    .from("routes")
    .select("id, wall_type, grade_value, grade_detail, name, hold_count")
    .eq("id", id)
    .single();

  if (error || !route) notFound();

  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <h1 className="mb-6 text-2xl font-bold text-[var(--chalk)]">암벽문제 수정</h1>
      <RouteEditForm route={route} />
      <div className="mt-6 rounded-2xl border border-red-200 p-4 dark:border-red-900">
        <h2 className="mb-2 text-sm font-semibold text-[var(--chalk)]">위험 구역</h2>
        <RouteFullDeleteButton routeId={route.id} routeName={route.name} />
      </div>
      <p className="mt-6">
        <Link href="/admin/routes" className="text-sm text-[var(--chalk-muted)] underline hover:text-[var(--chalk)]">
          목록으로
        </Link>
      </p>
    </div>
  );
}
```

- [ ] **Step 4: `src/app/admin/routes/RouteDeleteButton.tsx` 삭제** (더 이상 어디서도 import하지 않음 — Task B가 목록 페이지에서 이미 `RemoveFromSeasonButton`으로 대체했고, 완전삭제는 이 Task의 `RouteFullDeleteButton`이 담당)

- [ ] **Step 5: 검증**

Run: `npm run lint`
Expected: 기존 경고 외 에러 없음. (삭제한 `RouteDeleteButton.tsx`를 참조하는 곳이 남아있으면 빌드 에러가 날 것 — grep으로 `RouteDeleteButton` 참조가 하나도 안 남았는지 먼저 확인하고 삭제할 것.)

Run: `npm run build`
Expected: 빌드 성공.

- [ ] **Step 6: 파일만 작성/수정/삭제. git add/commit 안 함.**

## Context

Task B(목록 페이지, 이미 완료됨)가 `/admin/routes` 목록에서 "이번 시즌 제외" 버튼으로 전환했으므로, 이제 `RouteDeleteButton.tsx`(옛날 전체삭제 버튼)는 어디서도 쓰이지 않는다. 이 Task는 (1) 수정 페이지에서 점수 입력란을 빼고 (2) "완전삭제"를 수정 페이지의 "위험 구역"으로 옮기고 Task A에서 바꾼 FK RESTRICT 제약을 활용해 안전하게 만들고 (3) 안 쓰는 옛날 파일을 지운다.

먼저 `grep -rn "RouteDeleteButton" src/` 등으로 참조가 Task B 이후 정말 없는지 확인한 뒤 Step 4(파일 삭제)를 진행하라.

Work from `/Users/han/thebestclimbing`. 현재 브랜치 `feat/rank-season-phase2-data-model`에서 작업한다.

## Before You Begin

질문 있으면 지금 하라.

## Your Job

1. 위 Step 1~4를 정확히 수행 (Step 4 전에 반드시 grep으로 참조 확인)
2. `npm run lint`, `npm run build` 실행 — 둘 다 통과해야 함
3. git add/commit 안 함
4. Self-review
5. 보고

## Report Format

- **Status:** DONE | DONE_WITH_CONCERNS | BLOCKED | NEEDS_CONTEXT
- lint/build 결과, 변경/생성/삭제한 파일 목록, self-review findings, 우려사항

---

### Task D: `/admin/outdoor-routes` 목록 페이지를 시즌 기반으로 재작성 (외벽)

**Files:**
- Modify: `src/app/admin/outdoor-routes/page.tsx`
- Modify: `src/app/admin/outdoor-routes/OutdoorRouteForm.tsx`
- Create: `src/app/admin/outdoor-routes/AddExistingOutdoorRouteForm.tsx`
- Create: `src/app/admin/outdoor-routes/OutdoorRouteScoreForm.tsx`
- Create: `src/app/admin/outdoor-routes/RemoveFromSeasonButton.tsx`

Task B와 완전히 동일한 구조를 외벽 쪽에 적용한다 (`routes`→`outdoor_routes`, `route_season_points`→`outdoor_route_season_points`, 필드: `wall_type/grade_value/grade_detail/name/hold_count` → `outdoor_location/wall_type/grade_value/grade_detail/hold_color/clip_count`). 외벽엔 "이름(name)" 필드가 없으므로 검색은 "외벽+암벽구분+난이도+홀드색상"을 합친 라벨 문자열로 한다.

- [ ] **Step 1: `src/app/admin/outdoor-routes/OutdoorRouteForm.tsx` 전체를 아래 내용으로 교체**

```tsx
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { SubmitButton } from "@/components/SubmitButton";
import {
  OUTDOOR_LOCATION_LABELS,
  OUTDOOR_LOCATIONS,
  OUTDOOR_WALL_TYPE_LABELS,
  OUTDOOR_WALL_TYPES,
  GRADE_VALUES,
  GRADE_DETAILS,
  HOLD_COLOR_LABELS,
  HOLD_COLORS,
} from "@/types/database";
import type { OutdoorLocation, OutdoorWallType, HoldColor } from "@/types/database";

export default function OutdoorRouteForm({ seasonId }: { seasonId: string }) {
  const router = useRouter();
  const [location, setLocation] = useState<OutdoorLocation>("munhak");
  const [wallType, setWallType] = useState<OutdoorWallType>("vertical");
  const [gradeValue, setGradeValue] = useState<(typeof GRADE_VALUES)[number]>("10");
  const [gradeDetail, setGradeDetail] = useState<(typeof GRADE_DETAILS)[number]>("a");
  const [holdColor, setHoldColor] = useState<HoldColor>("red");
  const [rankPoint, setRankPoint] = useState<number | "">("");
  const [clipCount, setClipCount] = useState<number | "">("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (rankPoint === "" || clipCount === "") return;
    setError("");
    setLoading(true);
    const supabase = createClient();
    const { data: inserted, error: routeErr } = await supabase
      .from("outdoor_routes")
      .insert({
        outdoor_location: location,
        wall_type: wallType,
        grade_value: gradeValue,
        grade_detail: gradeDetail,
        hold_color: holdColor,
        clip_count: clipCount,
      })
      .select("id")
      .single();
    if (routeErr || !inserted) {
      setLoading(false);
      setError(routeErr?.message ?? "문제 등록에 실패했습니다.");
      return;
    }
    const { error: pointErr } = await supabase.from("outdoor_route_season_points").insert({
      route_id: inserted.id,
      season_id: seasonId,
      rank_point: rankPoint,
    });
    setLoading(false);
    if (pointErr) {
      setError(pointErr.message);
      return;
    }
    router.refresh();
    setRankPoint("");
    setClipCount("");
  }

  return (
    <form onSubmit={handleSubmit} className="card rounded-2xl p-6">
      <h2 className="mb-4 text-lg font-semibold text-[var(--chalk)]">문제 추가</h2>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div>
          <label className="mb-1 block text-sm text-[var(--chalk-muted)]">외벽</label>
          <select value={location} onChange={(e) => setLocation(e.target.value as OutdoorLocation)} className="input-base">
            {OUTDOOR_LOCATIONS.map((l) => (
              <option key={l} value={l}>{OUTDOOR_LOCATION_LABELS[l]}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-sm text-[var(--chalk-muted)]">암벽구분</label>
          <select value={wallType} onChange={(e) => setWallType(e.target.value as OutdoorWallType)} className="input-base">
            {OUTDOOR_WALL_TYPES.map((w) => (
              <option key={w} value={w}>{OUTDOOR_WALL_TYPE_LABELS[w]}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-sm text-[var(--chalk-muted)]">난이도(숫자)</label>
          <select value={gradeValue} onChange={(e) => setGradeValue(e.target.value as (typeof GRADE_VALUES)[number])} className="input-base">
            {GRADE_VALUES.map((g) => (
              <option key={g} value={g}>{g}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-sm text-[var(--chalk-muted)]">난이도(상세)</label>
          <select value={gradeDetail} onChange={(e) => setGradeDetail(e.target.value as (typeof GRADE_DETAILS)[number])} className="input-base">
            {GRADE_DETAILS.map((d) => (
              <option key={d} value={d}>{d}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-sm text-[var(--chalk-muted)]">홀드색상</label>
          <select value={holdColor} onChange={(e) => setHoldColor(e.target.value as HoldColor)} className="input-base">
            {HOLD_COLORS.map((c) => (
              <option key={c} value={c}>{HOLD_COLOR_LABELS[c]}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-sm text-[var(--chalk-muted)]">클립수 *</label>
          <input
            type="number"
            required
            min={1}
            value={clipCount === "" ? "" : clipCount}
            onChange={(e) => {
              const v = e.target.value;
              setClipCount(v === "" ? "" : (Number.isNaN(Number(v)) ? clipCount : Number(v)));
            }}
            className="input-base"
          />
        </div>
        <div>
          <label className="mb-1 block text-sm text-[var(--chalk-muted)]">랭크포인트 *</label>
          <input
            type="number"
            required
            value={rankPoint === "" ? "" : rankPoint}
            onChange={(e) => {
              const v = e.target.value;
              setRankPoint(v === "" ? "" : (Number.isNaN(Number(v)) ? rankPoint : Number(v)));
            }}
            className="input-base"
          />
        </div>
      </div>
      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
      <div className="mt-4">
        <SubmitButton loading={loading} loadingLabel="추가 중..." className="btn-primary disabled:pointer-events-none">
          추가
        </SubmitButton>
      </div>
    </form>
  );
}
```

(변경점: `rank_point`를 `outdoor_routes`에 넣지 않고 insert 성공 후 `outdoor_route_season_points`에 2차 insert. `seasonId` prop 추가.)

- [ ] **Step 2: `src/app/admin/outdoor-routes/OutdoorRouteScoreForm.tsx` 새로 생성** (Task B의 `RouteScoreForm.tsx`와 완전히 동일한 내용, 파일명만 다름)

```tsx
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { SubmitButton } from "@/components/SubmitButton";

export default function OutdoorRouteScoreForm({
  pointId,
  initialRankPoint,
}: {
  pointId: string;
  initialRankPoint: number;
}) {
  const router = useRouter();
  const [rankPoint, setRankPoint] = useState<number | "">(initialRankPoint);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSave() {
    if (rankPoint === "") {
      setError("점수를 입력해 주세요.");
      return;
    }
    setError("");
    setLoading(true);
    const supabase = createClient();
    const { error: err } = await supabase
      .from("outdoor_route_season_points")
      .update({ rank_point: rankPoint })
      .eq("id", pointId);
    setLoading(false);
    if (err) {
      setError(err.message);
      return;
    }
    router.refresh();
  }

  return (
    <div className="flex items-center gap-1.5">
      <input
        type="number"
        value={rankPoint === "" ? "" : rankPoint}
        onChange={(e) => {
          const v = e.target.value;
          setRankPoint(v === "" ? "" : (Number.isNaN(Number(v)) ? rankPoint : Number(v)));
        }}
        className="input-base w-20"
      />
      <SubmitButton
        loading={loading}
        loadingLabel="..."
        type="button"
        onClick={handleSave}
        className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 py-1 text-xs font-medium text-[var(--chalk)] hover:bg-[var(--surface-muted)] disabled:pointer-events-none"
      >
        저장
      </SubmitButton>
      {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
    </div>
  );
}
```

- [ ] **Step 3: `src/app/admin/outdoor-routes/RemoveFromSeasonButton.tsx` 새로 생성** (Task B와 동일 내용)

```tsx
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { LoadingSpinner } from "@/components/LoadingSpinner";

export default function RemoveFromSeasonButton({
  pointId,
  routeLabel,
}: {
  pointId: string;
  routeLabel: string;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function handleRemove() {
    if (!confirm(`"${routeLabel}"을(를) 이번 시즌에서 제외할까요?\n(문제 자체와 다른 시즌 기록은 그대로 유지됩니다)`)) return;
    setLoading(true);
    const supabase = createClient();
    await supabase.from("outdoor_route_season_points").delete().eq("id", pointId);
    setLoading(false);
    router.refresh();
  }

  return (
    <button
      type="button"
      onClick={handleRemove}
      disabled={loading}
      className="inline-flex items-center gap-1.5 rounded-lg border border-red-300 px-2.5 py-1.5 text-xs font-medium text-red-600 transition hover:bg-red-50 disabled:opacity-50 disabled:pointer-events-none dark:border-red-800 dark:text-red-400 dark:hover:bg-red-950"
    >
      {loading ? (
        <>
          <LoadingSpinner size="sm" className="text-red-600 dark:text-red-400" />
          제외 중...
        </>
      ) : (
        "이번 시즌 제외"
      )}
    </button>
  );
}
```

(indoor 버전과 prop 이름이 `routeName` 대신 `routeLabel`인 이유: 외벽은 문제에 고유 이름이 없고 위치+암벽구분+난이도+홀드색상을 합친 라벨로 식별하기 때문.)

- [ ] **Step 4: `src/app/admin/outdoor-routes/AddExistingOutdoorRouteForm.tsx` 새로 생성**

```tsx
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
};

function labelFor(r: RouteOption): string {
  const locationLabel = OUTDOOR_LOCATION_LABELS[r.outdoor_location as OutdoorLocation] ?? r.outdoor_location;
  const wallLabel = OUTDOOR_WALL_TYPE_LABELS[r.wall_type as OutdoorWallType] ?? r.wall_type;
  const grade = formatGrade(r.grade_value as GradeValue, r.grade_detail as GradeDetail);
  const colorLabel = HOLD_COLOR_LABELS[r.hold_color as HoldColor] ?? r.hold_color;
  return `${locationLabel} ${wallLabel} ${grade} ${colorLabel}`;
}

export default function AddExistingOutdoorRouteForm({
  seasonId,
  availableRoutes,
}: {
  seasonId: string;
  availableRoutes: RouteOption[];
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState("");
  const [rankPoint, setRankPoint] = useState<number | "">("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  if (availableRoutes.length === 0) {
    return null;
  }

  const q = query.trim().toLowerCase();
  const filtered = q
    ? availableRoutes.filter((r) => labelFor(r).toLowerCase().includes(q))
    : availableRoutes;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedId) {
      setError("추가할 문제를 선택해 주세요.");
      return;
    }
    if (rankPoint === "") {
      setError("랭크포인트를 입력해 주세요.");
      return;
    }
    setError("");
    setLoading(true);
    const supabase = createClient();
    const { error: err } = await supabase.from("outdoor_route_season_points").insert({
      route_id: selectedId,
      season_id: seasonId,
      rank_point: rankPoint,
    });
    setLoading(false);
    if (err) {
      setError(err.message);
      return;
    }
    router.refresh();
    setQuery("");
    setSelectedId("");
    setRankPoint("");
  }

  return (
    <form onSubmit={handleSubmit} className="card rounded-2xl p-6">
      <h2 className="mb-4 text-lg font-semibold text-[var(--chalk)]">기존 문제를 이번 시즌에 추가</h2>
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="sm:col-span-2">
          <label className="mb-1 block text-sm text-[var(--chalk-muted)]">문제 검색</label>
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="외벽·암벽구분·난이도·색상으로 검색"
            className="input-base mb-2"
          />
          <select
            value={selectedId}
            onChange={(e) => setSelectedId(e.target.value)}
            size={5}
            className="input-base h-auto"
          >
            {filtered.map((r) => (
              <option key={r.id} value={r.id}>{labelFor(r)}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-sm text-[var(--chalk-muted)]">랭크포인트 *</label>
          <input
            type="number"
            required
            value={rankPoint === "" ? "" : rankPoint}
            onChange={(e) => {
              const v = e.target.value;
              setRankPoint(v === "" ? "" : (Number.isNaN(Number(v)) ? rankPoint : Number(v)));
            }}
            className="input-base"
          />
        </div>
      </div>
      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
      <div className="mt-4">
        <SubmitButton loading={loading} loadingLabel="추가 중..." className="btn-primary disabled:pointer-events-none">
          이번 시즌에 추가
        </SubmitButton>
      </div>
    </form>
  );
}
```

- [ ] **Step 5: `src/app/admin/outdoor-routes/page.tsx` 전체를 아래 내용으로 교체**

```tsx
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import {
  OUTDOOR_LOCATION_LABELS,
  OUTDOOR_WALL_TYPE_LABELS,
  HOLD_COLOR_LABELS,
  formatGrade,
} from "@/types/database";
import type { GradeDetail, GradeValue, OutdoorWallType, OutdoorLocation, HoldColor, RankSeason } from "@/types/database";
import OutdoorRouteForm from "./OutdoorRouteForm";
import AddExistingOutdoorRouteForm from "./AddExistingOutdoorRouteForm";
import OutdoorRouteScoreForm from "./OutdoorRouteScoreForm";
import RemoveFromSeasonButton from "./RemoveFromSeasonButton";

export default async function AdminOutdoorRoutesPage({
  searchParams,
}: {
  searchParams: Promise<{ season?: string }>;
}) {
  const { season: seasonParam } = await searchParams;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/admin/outdoor-routes");

  const { data: myProfile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();
  if (myProfile?.role !== "admin") redirect("/");

  const { data: seasons, error: seasonsError } = await supabase
    .from("rank_seasons")
    .select("id, rank_type, year, half, start_month, end_month")
    .eq("rank_type", "outdoor")
    .order("year", { ascending: false })
    .order("start_month", { ascending: false });

  if (seasonsError) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-8">
        <h1 className="mb-4 text-2xl font-bold">외벽문제관리</h1>
        <p className="text-red-600">{seasonsError.message}</p>
      </div>
    );
  }

  const seasonList = (seasons ?? []) as RankSeason[];
  if (seasonList.length === 0) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-8">
        <h1 className="mb-4 text-2xl font-bold text-[var(--chalk)]">외벽문제관리</h1>
        <p className="text-[var(--chalk-muted)]">
          등록된 시즌이 없습니다.{" "}
          <Link href="/admin/seasons?type=outdoor" className="underline">시즌관리</Link>에서 먼저 시즌을 추가해주세요.
        </p>
      </div>
    );
  }

  const now = new Date();
  const todayYear = now.getFullYear();
  const todayMonth = now.getMonth() + 1;
  const activeSeason = seasonList.find(
    (s) => s.year === todayYear && todayMonth >= s.start_month && todayMonth <= s.end_month
  );
  const selectedSeasonId = seasonParam && seasonList.some((s) => s.id === seasonParam)
    ? seasonParam
    : (activeSeason?.id ?? seasonList[0].id);
  const selectedSeason = seasonList.find((s) => s.id === selectedSeasonId)!;

  const { data: points, error: pointsError } = await supabase
    .from("outdoor_route_season_points")
    .select("id, rank_point, route:outdoor_routes(id, outdoor_location, wall_type, grade_value, grade_detail, hold_color, clip_count)")
    .eq("season_id", selectedSeasonId);

  if (pointsError) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-8">
        <h1 className="mb-4 text-2xl font-bold">외벽문제관리</h1>
        <p className="text-red-600">{pointsError.message}</p>
      </div>
    );
  }

  type RouteJoined = {
    id: string;
    outdoor_location: string;
    wall_type: string;
    grade_value: string;
    grade_detail: string;
    hold_color: string;
    clip_count: number;
  };
  const rows = (points ?? [])
    .map((p) => {
      const route = Array.isArray(p.route) ? p.route[0] : p.route;
      return route ? { pointId: p.id as string, rankPoint: p.rank_point as number, route: route as RouteJoined } : null;
    })
    .filter((r): r is { pointId: string; rankPoint: number; route: RouteJoined } => r !== null);

  const inSeasonRouteIds = rows.map((r) => r.route.id);

  const { data: allRoutes } = await supabase
    .from("outdoor_routes")
    .select("id, outdoor_location, wall_type, grade_value, grade_detail, hold_color, clip_count")
    .order("created_at", { ascending: false });
  const availableRoutes = (allRoutes ?? []).filter((r) => !inSeasonRouteIds.includes(r.id));

  const seasonLabel = (s: RankSeason) => `${s.year}년 ${s.half === "spring" ? "상반기" : "하반기"} (${s.start_month}~${s.end_month}월)`;

  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <h1 className="mb-6 text-2xl font-bold text-[var(--chalk)]">외벽문제관리</h1>

      <form method="get" action="/admin/outdoor-routes" className="mb-6 flex flex-wrap items-center gap-2">
        <label htmlFor="season-select" className="text-sm text-[var(--chalk-muted)]">시즌</label>
        <select id="season-select" name="season" defaultValue={selectedSeasonId} className="input-base w-auto">
          {seasonList.map((s) => (
            <option key={s.id} value={s.id}>
              {seasonLabel(s)}{activeSeason?.id === s.id ? " · 현재" : ""}
            </option>
          ))}
        </select>
        <button type="submit" className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-sm font-medium text-[var(--chalk)] hover:bg-[var(--surface-muted)]">
          보기
        </button>
      </form>

      <OutdoorRouteForm seasonId={selectedSeasonId} />
      <div className="mt-6">
        <AddExistingOutdoorRouteForm seasonId={selectedSeasonId} availableRoutes={availableRoutes} />
      </div>

      <div className="mt-8 overflow-x-auto rounded-2xl border border-[var(--border)] bg-[var(--surface)] overflow-hidden -mx-4 sm:mx-0">
        <table className="w-full min-w-[480px] text-left text-sm">
          <thead>
            <tr className="border-b border-[var(--border)]">
              <th className="p-1.5 sm:p-2 font-medium text-[var(--chalk)]">외벽</th>
              <th className="p-1.5 sm:p-2 font-medium text-[var(--chalk)]">암벽구분</th>
              <th className="p-1.5 sm:p-2 font-medium text-[var(--chalk)]">난이도</th>
              <th className="p-1.5 sm:p-2 font-medium text-[var(--chalk)]">홀드색상</th>
              <th className="p-1.5 sm:p-2 font-medium text-[var(--chalk)]">클립수</th>
              <th className="p-1.5 sm:p-2 font-medium text-[var(--chalk)]">랭크포인트 ({seasonLabel(selectedSeason)})</th>
              <th className="p-1.5 sm:p-2 font-medium text-[var(--chalk)]">작업</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const locationLabel = OUTDOOR_LOCATION_LABELS[r.route.outdoor_location as OutdoorLocation] ?? r.route.outdoor_location;
              const wallLabel = OUTDOOR_WALL_TYPE_LABELS[r.route.wall_type as OutdoorWallType] ?? r.route.wall_type;
              const grade = formatGrade(r.route.grade_value as GradeValue, r.route.grade_detail as GradeDetail);
              const colorLabel = HOLD_COLOR_LABELS[r.route.hold_color as HoldColor] ?? r.route.hold_color;
              const label = `${locationLabel} ${wallLabel} ${grade} ${colorLabel}`;
              return (
                <tr key={r.pointId} className="border-b border-[var(--border)]">
                  <td className="p-1.5 sm:p-2 text-[var(--chalk-muted)]">{locationLabel}</td>
                  <td className="p-1.5 sm:p-2 text-[var(--chalk-muted)]">{wallLabel}</td>
                  <td className="p-1.5 sm:p-2 text-[var(--chalk-muted)]">{grade}</td>
                  <td className="p-1.5 sm:p-2 text-[var(--chalk-muted)]">{colorLabel}</td>
                  <td className="p-1.5 sm:p-2 text-[var(--chalk-muted)]">{r.route.clip_count ?? "-"}</td>
                  <td className="p-1.5 sm:p-2">
                    <OutdoorRouteScoreForm pointId={r.pointId} initialRankPoint={r.rankPoint} />
                  </td>
                  <td className="p-1.5 sm:p-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={`/admin/outdoor-routes/${r.route.id}/edit`}
                        className="inline-flex rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--chalk)] transition hover:bg-[var(--surface-muted)]"
                      >
                        수정
                      </Link>
                      <RemoveFromSeasonButton pointId={r.pointId} routeLabel={label} />
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {rows.length === 0 && (
        <p className="mt-4 text-[var(--chalk-muted)]">이 시즌에 등록된 문제가 없습니다.</p>
      )}
      <p className="mt-6">
        <Link href="/admin" className="text-sm text-[var(--chalk-muted)] underline hover:text-[var(--chalk)]">
          관리자 홈
        </Link>
      </p>
    </div>
  );
}
```

- [ ] **Step 6: 검증**

Run: `npm run lint`
Expected: 기존 경고 외 에러 없음.

Run: `npm run build`
Expected: 빌드 성공.

- [ ] **Step 7: 파일만 작성/수정. git add/commit 안 함.**

## Context

Task B의 실내 작업을 외벽(`outdoor_routes`/`outdoor_route_season_points`)에 동일하게 적용하는 작업이다. 유일한 구조적 차이는 외벽 문제에 "이름(name)" 필드가 없다는 것 — 그래서 검색/식별은 "외벽 위치 + 암벽구분 + 난이도 + 홀드색상"을 합친 라벨 문자열로 한다 (기존 `src/app/admin/outdoor-routes/OutdoorRouteDeleteButton.tsx`와 `page.tsx`에서 이미 쓰던 라벨 조합 방식, 그대로 재사용).

Work from `/Users/han/thebestclimbing`. 현재 브랜치 `feat/rank-season-phase2-data-model`에서 작업한다. Task B/C(실내)와 이 Task는 서로 다른 디렉토리(`admin/routes` vs `admin/outdoor-routes`)라 파일 충돌 없음.

## Before You Begin

질문 있으면 지금 하라.

## Your Job

1. 위 Step 1~5를 정확히 수행
2. `npm run lint`, `npm run build` 실행 — 둘 다 통과해야 함
3. git add/commit 안 함
4. Self-review
5. 보고

## Report Format

- **Status:** DONE | DONE_WITH_CONCERNS | BLOCKED | NEEDS_CONTEXT
- lint/build 결과, 변경/생성한 파일 목록, self-review findings, 우려사항

---

### Task E: `/admin/outdoor-routes/[id]/edit` 단순화 + 완전삭제 버튼 (외벽)

**Files:**
- Modify: `src/app/admin/outdoor-routes/[id]/edit/OutdoorRouteEditForm.tsx`
- Modify: `src/app/admin/outdoor-routes/[id]/edit/page.tsx`
- Create: `src/app/admin/outdoor-routes/OutdoorRouteFullDeleteButton.tsx`
- Delete: `src/app/admin/outdoor-routes/OutdoorRouteDeleteButton.tsx`

Task C와 동일한 구조.

- [ ] **Step 1: `src/app/admin/outdoor-routes/[id]/edit/OutdoorRouteEditForm.tsx` 전체를 아래 내용으로 교체** (점수 입력란 제거)

```tsx
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { SubmitButton } from "@/components/SubmitButton";
import {
  OUTDOOR_LOCATION_LABELS,
  OUTDOOR_LOCATIONS,
  OUTDOOR_WALL_TYPE_LABELS,
  OUTDOOR_WALL_TYPES,
  GRADE_VALUES,
  GRADE_DETAILS,
  HOLD_COLOR_LABELS,
  HOLD_COLORS,
} from "@/types/database";
import type { OutdoorLocation, OutdoorWallType, HoldColor } from "@/types/database";

type RouteInitial = {
  id: string;
  outdoor_location: string;
  wall_type: string;
  grade_value: string;
  grade_detail: string;
  hold_color: string;
  clip_count: number | null;
};

export default function OutdoorRouteEditForm({ route }: { route: RouteInitial }) {
  const router = useRouter();
  const [location, setLocation] = useState<OutdoorLocation>(route.outdoor_location as OutdoorLocation);
  const [wallType, setWallType] = useState<OutdoorWallType>(route.wall_type as OutdoorWallType);
  const [gradeValue, setGradeValue] = useState<(typeof GRADE_VALUES)[number]>(
    route.grade_value as (typeof GRADE_VALUES)[number]
  );
  const [gradeDetail, setGradeDetail] = useState<(typeof GRADE_DETAILS)[number]>(
    route.grade_detail as (typeof GRADE_DETAILS)[number]
  );
  const [holdColor, setHoldColor] = useState<HoldColor>(route.hold_color as HoldColor);
  const [clipCount, setClipCount] = useState<number | "">(
    route.clip_count != null ? route.clip_count : ""
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (clipCount === "") return;
    setError("");
    setLoading(true);
    const supabase = createClient();
    const { error: err } = await supabase
      .from("outdoor_routes")
      .update({
        outdoor_location: location,
        wall_type: wallType,
        grade_value: gradeValue,
        grade_detail: gradeDetail,
        hold_color: holdColor,
        clip_count: clipCount,
      })
      .eq("id", route.id);
    setLoading(false);
    if (err) {
      setError(err.message);
      return;
    }
    router.push("/admin/outdoor-routes");
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit} className="card rounded-2xl p-6">
      <h2 className="mb-4 text-lg font-semibold text-[var(--chalk)]">문제 수정</h2>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div>
          <label className="mb-1 block text-sm text-[var(--chalk-muted)]">외벽</label>
          <select value={location} onChange={(e) => setLocation(e.target.value as OutdoorLocation)} className="input-base">
            {OUTDOOR_LOCATIONS.map((l) => (
              <option key={l} value={l}>{OUTDOOR_LOCATION_LABELS[l]}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-sm text-[var(--chalk-muted)]">암벽구분</label>
          <select value={wallType} onChange={(e) => setWallType(e.target.value as OutdoorWallType)} className="input-base">
            {OUTDOOR_WALL_TYPES.map((w) => (
              <option key={w} value={w}>{OUTDOOR_WALL_TYPE_LABELS[w]}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-sm text-[var(--chalk-muted)]">난이도(숫자)</label>
          <select value={gradeValue} onChange={(e) => setGradeValue(e.target.value as (typeof GRADE_VALUES)[number])} className="input-base">
            {GRADE_VALUES.map((g) => (
              <option key={g} value={g}>{g}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-sm text-[var(--chalk-muted)]">난이도(상세)</label>
          <select value={gradeDetail} onChange={(e) => setGradeDetail(e.target.value as (typeof GRADE_DETAILS)[number])} className="input-base">
            {GRADE_DETAILS.map((d) => (
              <option key={d} value={d}>{d}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-sm text-[var(--chalk-muted)]">홀드색상</label>
          <select value={holdColor} onChange={(e) => setHoldColor(e.target.value as HoldColor)} className="input-base">
            {HOLD_COLORS.map((c) => (
              <option key={c} value={c}>{HOLD_COLOR_LABELS[c]}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-sm text-[var(--chalk-muted)]">클립수 *</label>
          <input
            type="number"
            required
            min={1}
            value={clipCount === "" ? "" : clipCount}
            onChange={(e) => {
              const v = e.target.value;
              setClipCount(v === "" ? "" : (Number.isNaN(Number(v)) ? clipCount : Number(v)));
            }}
            className="input-base"
          />
        </div>
      </div>
      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
      <div className="mt-4 flex gap-2">
        <Link
          href="/admin/outdoor-routes"
          className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-4 py-2.5 text-sm font-medium text-[var(--chalk)] transition hover:bg-[var(--surface)]"
        >
          목록
        </Link>
        <SubmitButton loading={loading} loadingLabel="저장 중..." className="btn-primary disabled:pointer-events-none">
          저장
        </SubmitButton>
      </div>
    </form>
  );
}
```

- [ ] **Step 2: `src/app/admin/outdoor-routes/OutdoorRouteFullDeleteButton.tsx` 새로 생성**

```tsx
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { LoadingSpinner } from "@/components/LoadingSpinner";

export default function OutdoorRouteFullDeleteButton({
  routeId,
  routeLabel,
}: {
  routeId: string;
  routeLabel: string;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleDelete() {
    if (!confirm(`"${routeLabel}"을(를) 완전삭제할까요?\n이 문제와 관련된 모든 시즌의 점수 기록이 영구 삭제되며 되돌릴 수 없습니다.`)) return;
    setError("");
    setLoading(true);
    const supabase = createClient();
    const { error: err } = await supabase.from("outdoor_routes").delete().eq("id", routeId);
    setLoading(false);
    if (err) {
      setError(
        err.code === "23503"
          ? "운동일지 기록이 있어 삭제할 수 없습니다. '이번 시즌 제외'를 사용하세요."
          : err.message
      );
      return;
    }
    router.push("/admin/outdoor-routes");
    router.refresh();
  }

  return (
    <div>
      <button
        type="button"
        onClick={handleDelete}
        disabled={loading}
        className="inline-flex items-center gap-1.5 rounded-lg border border-red-300 px-3 py-2 text-sm font-medium text-red-600 transition hover:bg-red-50 disabled:opacity-50 disabled:pointer-events-none dark:border-red-800 dark:text-red-400 dark:hover:bg-red-950"
      >
        {loading ? (
          <>
            <LoadingSpinner size="sm" className="text-red-600 dark:text-red-400" />
            삭제 중...
          </>
        ) : (
          "문제 완전삭제"
        )}
      </button>
      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
    </div>
  );
}
```

- [ ] **Step 3: `src/app/admin/outdoor-routes/[id]/edit/page.tsx` 전체를 아래 내용으로 교체**

```tsx
import Link from "next/link";
import { redirect, notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import {
  OUTDOOR_LOCATION_LABELS,
  OUTDOOR_WALL_TYPE_LABELS,
  HOLD_COLOR_LABELS,
  formatGrade,
} from "@/types/database";
import type { GradeDetail, GradeValue, OutdoorWallType, OutdoorLocation, HoldColor } from "@/types/database";
import OutdoorRouteEditForm from "./OutdoorRouteEditForm";
import OutdoorRouteFullDeleteButton from "../../OutdoorRouteFullDeleteButton";

export default async function AdminOutdoorRouteEditPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/admin/outdoor-routes/" + id + "/edit");

  const { data: myProfile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();
  if (myProfile?.role !== "admin") redirect("/");

  const { data: route, error } = await supabase
    .from("outdoor_routes")
    .select("id, outdoor_location, wall_type, grade_value, grade_detail, hold_color, clip_count")
    .eq("id", id)
    .single();

  if (error || !route) notFound();

  const locationLabel = OUTDOOR_LOCATION_LABELS[route.outdoor_location as OutdoorLocation] ?? route.outdoor_location;
  const wallLabel = OUTDOOR_WALL_TYPE_LABELS[route.wall_type as OutdoorWallType] ?? route.wall_type;
  const grade = formatGrade(route.grade_value as GradeValue, route.grade_detail as GradeDetail);
  const colorLabel = HOLD_COLOR_LABELS[route.hold_color as HoldColor] ?? route.hold_color;
  const routeLabel = `${locationLabel} ${wallLabel} ${grade} ${colorLabel}`;

  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <h1 className="mb-6 text-2xl font-bold text-[var(--chalk)]">외벽문제 수정</h1>
      <OutdoorRouteEditForm route={route} />
      <div className="mt-6 rounded-2xl border border-red-200 p-4 dark:border-red-900">
        <h2 className="mb-2 text-sm font-semibold text-[var(--chalk)]">위험 구역</h2>
        <OutdoorRouteFullDeleteButton routeId={route.id} routeLabel={routeLabel} />
      </div>
      <p className="mt-6">
        <Link href="/admin/outdoor-routes" className="text-sm text-[var(--chalk-muted)] underline hover:text-[var(--chalk)]">
          목록으로
        </Link>
      </p>
    </div>
  );
}
```

- [ ] **Step 4: `src/app/admin/outdoor-routes/OutdoorRouteDeleteButton.tsx` 삭제** (Task D가 목록 페이지에서 이미 `RemoveFromSeasonButton`으로 대체했는지 먼저 grep으로 확인 후 삭제)

- [ ] **Step 5: 검증**

Run: `npm run lint`
Expected: 기존 경고 외 에러 없음.

Run: `npm run build`
Expected: 빌드 성공.

- [ ] **Step 6: 파일만 작성/수정/삭제. git add/commit 안 함.**

## Context

Task C의 외벽 버전. `grep -rn "OutdoorRouteDeleteButton" src/`로 참조가 Task D 이후 정말 없는지 먼저 확인한 뒤 Step 4(파일 삭제)를 진행하라.

Work from `/Users/han/thebestclimbing`. 현재 브랜치 `feat/rank-season-phase2-data-model`에서 작업한다.

## Before You Begin

질문 있으면 지금 하라.

## Your Job

1. 위 Step 1~4를 정확히 수행 (Step 4 전에 반드시 grep으로 참조 확인)
2. `npm run lint`, `npm run build` 실행 — 둘 다 통과해야 함
3. git add/commit 안 함
4. Self-review
5. 보고

## Report Format

- **Status:** DONE | DONE_WITH_CONCERNS | BLOCKED | NEEDS_CONTEXT
- lint/build 결과, 변경/생성/삭제한 파일 목록, self-review findings, 우려사항

---

## `rank_point` 컬럼 제거는 2-2 범위에서 제외함 (중요)

애초 설계 문서엔 "Task F: `rank_point` 컬럼 제거"가 2-2 마지막 작업으로 있었으나, self-review 중 아래 코드들이 여전히 `routes.rank_point`/`outdoor_routes.rank_point`를 **직접** 읽고 있다는 걸 확인했다:

- `src/lib/rank-point-leaders.ts`, `src/lib/outdoor-rank-point-leaders.ts` (메인 화면 센터랭크/외벽랭크 위젯, `/statistics/ranking`, `/statistics/outdoor-ranking`가 이걸 통해 집계함)
- `src/app/member/page.tsx`
- `src/app/api/profiles/[profileId]/completed-routes/route.ts`, `completed-outdoor-routes/route.ts`

이 코드들은 "랭킹/통계 화면의 시즌화"(2-4)에서 다뤄야 할 범위라서, 지금 Task B~E만으로는 전혀 건드리지 않는다. 그 상태에서 `rank_point` 컬럼을 지우면 위 목록의 화면들이 즉시 깨진다. 그래서 **컬럼 제거는 2-2에서 하지 않고, 2-4가 이 코드들을 전부 `route_season_points`/`outdoor_route_season_points` 기반으로 옮긴 뒤에 마지막으로 처리한다.**

이번 2-2가 끝나면 `routes.rank_point`/`outdoor_routes.rank_point`는 당분간 "아무도 안 쓰지만 존재하는" 상태로 남는다 — 의도된 상태다.

---

## 전체 완료 후 (컨트롤러가 직접 수행)

1. Task A의 마이그레이션(`041_route_logs_fk_restrict.sql`)을 사용자 확인 후 프로덕션 DB에 적용
2. 수동 시나리오 확인:
   - `/admin/routes`에서 시즌 전환 시 목록이 바뀌는지
   - 새 문제 등록 → 해당 시즌에만 보이는지
   - 기존 문제 검색 추가 → `routes` row는 안 늘고 점수만 추가되는지
   - "이번 시즌 제외" → 문제는 남고 점수만 사라지는지
   - "문제 완전삭제" → 운동일지 없는 문제는 삭제되고, 있는 문제는 에러 메시지와 함께 막히는지
   - `/admin/outdoor-routes`도 동일하게 확인
   - 기존 메인 화면 센터랭크/외벽랭크 위젯, `/statistics/ranking`, `/member` 페이지가 여전히 정상 표시되는지 (아직 옛 `rank_point` 컬럼을 읽고 있으므로 그대로 동작해야 함)
3. 최종 `npm run build` 재확인
