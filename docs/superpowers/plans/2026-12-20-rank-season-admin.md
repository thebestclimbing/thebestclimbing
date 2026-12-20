# 랭크 시즌 관리 화면 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `/admin/seasons`에서 실내/외벽 랭크 시즌(연도+상반기/하반기, 월범위)을 관리하는 화면을 만든다.

**Architecture:** `rank_seasons` 테이블 1개(`rank_type` 컬럼으로 실내/외벽 구분) + RLS 정책. 이 프로젝트의 기존 admin CRUD 화면들(`src/app/admin/outdoor-routes/*`)과 동일하게, 커스텀 API 라우트 없이 **서버 컴포넌트에서 초기 데이터 조회 + 클라이언트 컴포넌트에서 브라우저 Supabase client로 직접 insert/update/delete**하는 패턴을 그대로 따른다. 쓰기 권한은 DB RLS 정책(`profiles.role = 'admin'`)이 강제한다.

**Tech Stack:** Next.js 16 App Router, Supabase (Postgres + RLS), Tailwind CSS v4. 이 프로젝트에는 자동화된 테스트 스위트가 없다(package.json에 test 스크립트 없음, `*.test.ts` 파일 전무) — 따라서 각 작업 단계의 "테스트" 대신 `npm run lint` / `npm run build`로 타입·문법을 검증하고, 마지막 Task에서 브라우저 수동 확인을 수행한다.

---

## 사전 확인 사항

- Task 1의 마이그레이션을 Supabase 프로덕션 DB에 적용하는 것은 **실제 운영 DB 변경**이다. 적용 직전에 반드시 사용자에게 "지금 프로덕션 DB에 마이그레이션을 적용할까요?"라고 확인받는다 (기존 세션 규칙과 동일).
- 현재 최신 마이그레이션 번호는 `038_outdoor_routes_hold_color_add_gray_mint.sql` → 이번 마이그레이션은 `039`.

---

### Task 1: `rank_seasons` 테이블 생성 + RLS

**Files:**
- Create: `supabase/migrations/039_create_rank_seasons.sql`

- [ ] **Step 1: 마이그레이션 파일 작성**

```sql
CREATE TABLE rank_seasons (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  rank_type TEXT NOT NULL CHECK (rank_type IN ('indoor', 'outdoor')),
  year INTEGER NOT NULL,
  half TEXT NOT NULL CHECK (half IN ('spring', 'winter')),
  start_month INTEGER NOT NULL CHECK (start_month BETWEEN 1 AND 12),
  end_month INTEGER NOT NULL CHECK (end_month BETWEEN 1 AND 12 AND end_month >= start_month),
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  UNIQUE (rank_type, year, half)
);

ALTER TABLE rank_seasons ENABLE ROW LEVEL SECURITY;

CREATE POLICY "rank_seasons_select" ON rank_seasons
  FOR SELECT TO authenticated USING (true);

CREATE POLICY "rank_seasons_insert" ON rank_seasons
  FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin')
  );

CREATE POLICY "rank_seasons_update" ON rank_seasons
  FOR UPDATE TO authenticated
  USING (
    EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin')
  );

CREATE POLICY "rank_seasons_delete" ON rank_seasons
  FOR DELETE TO authenticated
  USING (
    EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin')
  );
```

- [ ] **Step 2: 사용자에게 프로덕션 적용 여부 확인 후, 승인되면 Supabase MCP `apply_migration`으로 적용**

적용 후 확인:

```sql
SELECT table_name FROM information_schema.tables WHERE table_name = 'rank_seasons';
```

Expected: 1 row 반환.

- [ ] **Step 3: Commit**

```bash
git add supabase/migrations/039_create_rank_seasons.sql
git commit -m "feat: rank_seasons 테이블 및 RLS 정책 추가"
```

---

### Task 2: 타입/상수 추가 (`src/types/database.ts`)

**Files:**
- Modify: `src/types/database.ts:24-27` (타입 추가), `src/types/database.ts:198` 부근 (Database 매핑 추가), `src/types/database.ts:247-251` (상수 추가)

- [ ] **Step 1: `RankType`, `SeasonHalf`, `RankSeason` 타입 추가**

`src/types/database.ts`의 `GradeDetail` 정의(현재 25번째 줄) 바로 다음에 추가:

```ts
export type RankType = "indoor" | "outdoor";
export type SeasonHalf = "spring" | "winter";
```

`PhotoAlbumPost` interface(현재 174-182줄) 바로 다음, `// Supabase 제네릭 타입` 주석 이전에 추가:

```ts
export interface RankSeason {
  id: string;
  rank_type: RankType;
  year: number;
  half: SeasonHalf;
  start_month: number;
  end_month: number;
  created_at: string;
  updated_at: string;
}
```

- [ ] **Step 2: `Database` 제네릭의 `Tables`에 `rank_seasons` 매핑 추가**

`photo_album_posts: { ... };` 줄(현재 200번째 줄) 바로 다음에 추가:

```ts
      rank_seasons: { Row: RankSeason; Insert: Omit<RankSeason, "id" | "created_at" | "updated_at">; Update: Partial<RankSeason> };
```

- [ ] **Step 3: 라벨 상수 추가**

파일 맨 끝(`formatGrade` 함수, 현재 249-251줄) 다음에 추가:

```ts
export const RANK_TYPE_LABELS: Record<RankType, string> = {
  indoor: "실내",
  outdoor: "외벽",
};

export const SEASON_HALF_LABELS: Record<SeasonHalf, string> = {
  spring: "상반기",
  winter: "하반기",
};

export const SEASON_MONTHS: number[] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
```

- [ ] **Step 4: 검증**

Run: `npm run lint`
Expected: 기존 경고(`events/[id]/page.tsx`의 `isDone` unused) 외 에러 없음.

- [ ] **Step 5: Commit**

```bash
git add src/types/database.ts
git commit -m "feat: RankSeason 타입 및 라벨 상수 추가"
```

---

### Task 3: 관리자 홈 메뉴에 "시즌관리" 링크 추가

**Files:**
- Modify: `src/app/admin/page.tsx`

- [ ] **Step 1: "외벽문제관리" 링크 다음에 "시즌관리" 링크 추가**

`src/app/admin/page.tsx`에서 아래 블록:

```tsx
        <li>
          <Link href="/admin/outdoor-routes" className="text-blue-600 hover:underline">
            외벽문제관리
          </Link>
        </li>
```

을 아래로 교체:

```tsx
        <li>
          <Link href="/admin/outdoor-routes" className="text-blue-600 hover:underline">
            외벽문제관리
          </Link>
        </li>
        <li>
          <Link href="/admin/seasons" className="text-blue-600 hover:underline">
            시즌관리
          </Link>
        </li>
```

- [ ] **Step 2: 검증**

Run: `npm run lint`
Expected: 에러 없음.

- [ ] **Step 3: Commit**

```bash
git add src/app/admin/page.tsx
git commit -m "feat: 관리자 메뉴에 시즌관리 링크 추가"
```

---

### Task 4: `SeasonMonthRangeForm` 컴포넌트 (시즌 1개의 월범위 수정 폼)

**Files:**
- Create: `src/app/admin/seasons/SeasonMonthRangeForm.tsx`

- [ ] **Step 1: 컴포넌트 작성**

```tsx
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { SubmitButton } from "@/components/SubmitButton";
import { SEASON_HALF_LABELS, SEASON_MONTHS } from "@/types/database";
import type { RankSeason } from "@/types/database";

export default function SeasonMonthRangeForm({
  season,
  sibling,
  isActive,
}: {
  season: RankSeason;
  sibling: RankSeason | null;
  isActive: boolean;
}) {
  const router = useRouter();
  const [startMonth, setStartMonth] = useState(season.start_month);
  const [endMonth, setEndMonth] = useState(season.end_month);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  function validate(): string | null {
    if (startMonth > endMonth) return "시작월은 끝월보다 늦을 수 없습니다.";
    if (!sibling) return null;
    if (season.half === "spring" && endMonth >= sibling.start_month) {
      return `하반기(${sibling.start_month}월 시작)와 겹칩니다.`;
    }
    if (season.half === "winter" && startMonth <= sibling.end_month) {
      return `상반기(${sibling.end_month}월 종료)와 겹칩니다.`;
    }
    return null;
  }

  async function handleSave() {
    const validationError = validate();
    if (validationError) {
      setError(validationError);
      return;
    }
    setError("");
    setLoading(true);
    const supabase = createClient();
    const { error: err } = await supabase
      .from("rank_seasons")
      .update({ start_month: startMonth, end_month: endMonth })
      .eq("id", season.id);
    setLoading(false);
    if (err) {
      setError(err.message);
      return;
    }
    router.refresh();
  }

  return (
    <div className="rounded-xl border border-[var(--border)] p-4">
      <div className="mb-2 flex items-center gap-2">
        <span className="font-medium text-[var(--chalk)]">{SEASON_HALF_LABELS[season.half]}</span>
        {isActive && (
          <span className="rounded-full bg-green-100 px-2 py-0.5 text-xs font-medium text-green-700 dark:bg-green-900 dark:text-green-300">
            진행중
          </span>
        )}
      </div>
      <div className="flex items-center gap-2">
        <select
          value={startMonth}
          onChange={(e) => setStartMonth(Number(e.target.value))}
          className="input-base"
        >
          {SEASON_MONTHS.map((m) => (
            <option key={m} value={m}>{m}월</option>
          ))}
        </select>
        <span className="text-[var(--chalk-muted)]">~</span>
        <select
          value={endMonth}
          onChange={(e) => setEndMonth(Number(e.target.value))}
          className="input-base"
        >
          {SEASON_MONTHS.map((m) => (
            <option key={m} value={m}>{m}월</option>
          ))}
        </select>
      </div>
      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
      <div className="mt-3">
        <SubmitButton
          loading={loading}
          loadingLabel="저장 중..."
          type="button"
          onClick={handleSave}
          className="btn-primary disabled:pointer-events-none"
        >
          저장
        </SubmitButton>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: 검증**

Run: `npm run lint`
Expected: 에러 없음.

- [ ] **Step 3: Commit**

```bash
git add src/app/admin/seasons/SeasonMonthRangeForm.tsx
git commit -m "feat: 시즌 월범위 수정 폼 컴포넌트 추가"
```

---

### Task 5: `AddYearButton` 컴포넌트 (연도 추가)

**Files:**
- Create: `src/app/admin/seasons/AddYearButton.tsx`

- [ ] **Step 1: 컴포넌트 작성**

```tsx
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { SubmitButton } from "@/components/SubmitButton";
import { RANK_TYPE_LABELS } from "@/types/database";
import type { RankType } from "@/types/database";

export default function AddYearButton({
  rankType,
  nextYear,
}: {
  rankType: RankType;
  nextYear: number;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleAdd() {
    setError("");
    setLoading(true);
    const supabase = createClient();
    const { error: err } = await supabase.from("rank_seasons").insert([
      { rank_type: rankType, year: nextYear, half: "spring", start_month: 1, end_month: 6 },
      { rank_type: rankType, year: nextYear, half: "winter", start_month: 7, end_month: 12 },
    ]);
    setLoading(false);
    if (err) {
      setError(err.message);
      return;
    }
    router.refresh();
  }

  return (
    <div>
      <SubmitButton
        loading={loading}
        loadingLabel="추가 중..."
        type="button"
        onClick={handleAdd}
        className="btn-primary disabled:pointer-events-none"
      >
        {RANK_TYPE_LABELS[rankType]} {nextYear}년 시즌 추가
      </SubmitButton>
      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
    </div>
  );
}
```

- [ ] **Step 2: 검증**

Run: `npm run lint`
Expected: 에러 없음.

- [ ] **Step 3: Commit**

```bash
git add src/app/admin/seasons/AddYearButton.tsx
git commit -m "feat: 시즌 연도 추가 버튼 컴포넌트 추가"
```

---

### Task 6: `DeleteYearButton` 컴포넌트 (최신 연도 삭제)

**Files:**
- Create: `src/app/admin/seasons/DeleteYearButton.tsx`

- [ ] **Step 1: 컴포넌트 작성**

```tsx
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { LoadingSpinner } from "@/components/LoadingSpinner";

export default function DeleteYearButton({
  year,
  seasonIds,
}: {
  year: number;
  seasonIds: string[];
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function handleDelete() {
    if (!confirm(`${year}년 시즌(상반기/하반기)을 삭제할까요?`)) return;
    setLoading(true);
    const supabase = createClient();
    await supabase.from("rank_seasons").delete().in("id", seasonIds);
    setLoading(false);
    router.refresh();
  }

  return (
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
        `${year}년 삭제`
      )}
    </button>
  );
}
```

- [ ] **Step 2: 검증**

Run: `npm run lint`
Expected: 에러 없음.

- [ ] **Step 3: Commit**

```bash
git add src/app/admin/seasons/DeleteYearButton.tsx
git commit -m "feat: 시즌 연도 삭제 버튼 컴포넌트 추가"
```

---

### Task 7: `/admin/seasons` 페이지 작성 (전체 조립)

**Files:**
- Create: `src/app/admin/seasons/page.tsx`

- [ ] **Step 1: 페이지 작성**

```tsx
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { RANK_TYPE_LABELS } from "@/types/database";
import type { RankSeason, RankType } from "@/types/database";
import SeasonMonthRangeForm from "./SeasonMonthRangeForm";
import AddYearButton from "./AddYearButton";
import DeleteYearButton from "./DeleteYearButton";

export default async function AdminSeasonsPage({
  searchParams,
}: {
  searchParams: Promise<{ type?: string }>;
}) {
  const { type } = await searchParams;
  const rankType: RankType = type === "outdoor" ? "outdoor" : "indoor";

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/admin/seasons");

  const { data: myProfile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();
  if (myProfile?.role !== "admin") redirect("/");

  const { data: seasons, error } = await supabase
    .from("rank_seasons")
    .select("id, rank_type, year, half, start_month, end_month, created_at, updated_at")
    .eq("rank_type", rankType)
    .order("year", { ascending: false });

  if (error) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-8">
        <h1 className="mb-4 text-2xl font-bold">시즌관리</h1>
        <p className="text-red-600">{error.message}</p>
      </div>
    );
  }

  const list = (seasons ?? []) as RankSeason[];
  const years = Array.from(new Set(list.map((s) => s.year))).sort((a, b) => b - a);
  const maxYear = years[0];
  const nextYear = (maxYear ?? new Date().getFullYear() - 1) + 1;

  const now = new Date();
  const todayYear = now.getFullYear();
  const todayMonth = now.getMonth() + 1;

  function isActive(s: RankSeason) {
    return s.year === todayYear && todayMonth >= s.start_month && todayMonth <= s.end_month;
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <h1 className="mb-6 text-2xl font-bold text-[var(--chalk)]">시즌관리</h1>

      <div className="mb-6 flex gap-2">
        <Link
          href="/admin/seasons?type=indoor"
          className={`rounded-lg px-3 py-1.5 text-sm font-medium ${
            rankType === "indoor"
              ? "bg-[var(--chalk)] text-[var(--surface)]"
              : "border border-[var(--border)] text-[var(--chalk-muted)]"
          }`}
        >
          {RANK_TYPE_LABELS.indoor}
        </Link>
        <Link
          href="/admin/seasons?type=outdoor"
          className={`rounded-lg px-3 py-1.5 text-sm font-medium ${
            rankType === "outdoor"
              ? "bg-[var(--chalk)] text-[var(--surface)]"
              : "border border-[var(--border)] text-[var(--chalk-muted)]"
          }`}
        >
          {RANK_TYPE_LABELS.outdoor}
        </Link>
      </div>

      <div className="mb-6">
        <AddYearButton rankType={rankType} nextYear={nextYear} />
      </div>

      <div className="flex flex-col gap-4">
        {years.map((year) => {
          const seasonsOfYear = list.filter((s) => s.year === year);
          const spring = seasonsOfYear.find((s) => s.half === "spring") ?? null;
          const winter = seasonsOfYear.find((s) => s.half === "winter") ?? null;
          return (
            <div key={year} className="card rounded-2xl p-6">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-lg font-semibold text-[var(--chalk)]">{year}년</h2>
                {year === maxYear && (
                  <DeleteYearButton year={year} seasonIds={seasonsOfYear.map((s) => s.id)} />
                )}
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                {spring && (
                  <SeasonMonthRangeForm season={spring} sibling={winter} isActive={isActive(spring)} />
                )}
                {winter && (
                  <SeasonMonthRangeForm season={winter} sibling={spring} isActive={isActive(winter)} />
                )}
              </div>
            </div>
          );
        })}
      </div>

      {years.length === 0 && (
        <p className="mt-4 text-[var(--chalk-muted)]">등록된 시즌이 없습니다. 연도를 추가해주세요.</p>
      )}

      <p className="mt-6">
        <Link
          href="/admin"
          className="text-sm text-[var(--chalk-muted)] underline hover:text-[var(--chalk)]"
        >
          관리자 홈
        </Link>
      </p>
    </div>
  );
}
```

- [ ] **Step 2: 검증**

Run: `npm run lint`
Expected: 에러 없음.

Run: `npm run build`
Expected: 빌드 성공 (타입 에러 없음).

- [ ] **Step 3: Commit**

```bash
git add src/app/admin/seasons/page.tsx
git commit -m "feat: 시즌관리 관리자 화면 추가"
```

---

### Task 8: 수동 end-to-end 확인

**Files:** 없음 (검증 전용 Task)

- [ ] **Step 1: 개발 서버 실행**

Run: `npm run dev`

- [ ] **Step 2: 브라우저에서 admin 계정으로 `/admin/seasons` 접속, 아래 시나리오 확인**

1. "실내" 탭에서 "연도 추가" 클릭 → 해당 연도의 상반기(1~6월)/하반기(7~12월) 카드가 생성되는지
2. 오늘 날짜가 속한 반기에 "진행중" 뱃지가 뜨는지
3. 상반기 끝월을 7월로 바꾸고 저장 시도 → "하반기(7월 시작)와 겹칩니다." 에러가 뜨는지 (하반기가 7월 시작인 경우)
4. 상반기 끝월을 5월로 바꾸고 저장 → 정상 저장되고 새로고침 후에도 유지되는지
5. "외벽" 탭으로 전환 → 실내와 별개의 데이터가 보이는지 (처음엔 비어있어야 함)
6. 외벽 탭에서도 연도 추가 테스트
7. 최신 연도 "삭제" 클릭 → confirm 후 해당 연도 카드가 사라지는지, 바로 아래 연도에는 삭제 버튼이 없는지(최대 연도만 삭제 가능)
8. admin이 아닌 일반 회원 계정으로 `/admin/seasons` 접속 시 `/`로 리다이렉트되는지

- [ ] **Step 3: 문제 없으면 최종 커밋이 모두 반영됐는지 확인**

```bash
git log --oneline -8
git status
```

Expected: Task 1~7 커밋이 순서대로 보이고, working tree에 의도치 않은 변경 없음.

---

## 참고: 2단계(이번 계획 범위 밖)

- `routes` / `outdoor_routes`에 시즌 FK 연결
- `exercise_logs` / `outdoor_exercise_logs`에 시즌 FK 연결 또는 `logged_at` 기준 시즌 매핑
- `rank-point-leaders.ts` / `outdoor-rank-point-leaders.ts`를 시즌별로 필터링하도록 변경
- 기존 데이터에 대한 시즌 백필 마이그레이션
