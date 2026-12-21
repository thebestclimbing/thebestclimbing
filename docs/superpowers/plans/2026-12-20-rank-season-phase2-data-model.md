# 랭크 시즌제 2-1: 데이터 모델 마이그레이션 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `route_season_points`/`outdoor_route_season_points` 테이블을 추가하고, `exercise_logs`/`outdoor_exercise_logs`에 `season_id`를 추가해서, 기존 데이터를 현재 활성 시즌(2026 하반기)으로 백필한다. `routes`/`outdoor_routes`의 `rank_point` 컬럼은 이번엔 그대로 둔다 (2-2 완료 후 별도 제거).

**Architecture:** 순수 DB 마이그레이션 1개 + TypeScript 타입 추가. 화면 변경 없음 (기존 `/admin/routes`, `/admin/outdoor-routes`, 랭킹 화면은 지금처럼 `rank_point` 컬럼을 계속 읽고 쓰며 정상 동작 — 이번 작업은 새 테이블/컬럼을 "추가"만 하는 단계).

**Tech Stack:** Supabase Postgres, TypeScript. 자동화된 테스트 없음 — `npm run lint`/`npm run build` + SQL 쿼리로 직접 검증한다.

---

## 사전 확인 사항

- 현재 DB 상태(2026-12-20 기준): `rank_seasons`에 `indoor 2026 상반기(1-6)/하반기(7-12)`만 존재, outdoor는 0건. `routes` 50건 전부 `rank_point` 값 있음, `outdoor_routes` 24건 전부 값 있음. `exercise_logs` 870건, `outdoor_exercise_logs` 35건.
- 다음 마이그레이션 번호는 `040` (최신: `039_create_rank_seasons.sql`).
- Task 1의 마이그레이션을 프로덕션 DB에 적용하는 것은 **실제 운영 DB 변경**이므로, 적용 직전에 반드시 사용자에게 확인받는다.
- **커밋 정책:** 이 세션의 규칙에 따라 각 Task의 git add/commit은 사용자가 "커밋해"라고 명시적으로 말하기 전까지 수행하지 않는다. 아래 각 Task의 "Commit" 스텝은 파일로 작성은 하되, 실제 `git commit` 실행은 컨트롤러(메인 세션)가 사용자 지시를 받은 뒤에 일괄 수행한다.

---

### Task 1: `route_season_points`/`outdoor_route_season_points` 생성 + `season_id` 추가 + 백필

**Files:**
- Create: `supabase/migrations/040_route_season_points_and_log_season.sql`

- [ ] **Step 1: 마이그레이션 파일 작성**

```sql
-- 1. 시즌별 문제 점수 테이블 (routes/outdoor_routes가 별도 테이블인 것과 동일하게 분리)
CREATE TABLE route_season_points (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  route_id UUID NOT NULL REFERENCES routes(id) ON DELETE CASCADE,
  season_id UUID NOT NULL REFERENCES rank_seasons(id) ON DELETE RESTRICT,
  rank_point INTEGER NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  UNIQUE (route_id, season_id)
);

CREATE TABLE outdoor_route_season_points (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  route_id UUID NOT NULL REFERENCES outdoor_routes(id) ON DELETE CASCADE,
  season_id UUID NOT NULL REFERENCES rank_seasons(id) ON DELETE RESTRICT,
  rank_point INTEGER NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  UNIQUE (route_id, season_id)
);

ALTER TABLE route_season_points ENABLE ROW LEVEL SECURITY;
ALTER TABLE outdoor_route_season_points ENABLE ROW LEVEL SECURITY;

CREATE POLICY "route_season_points_select" ON route_season_points
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "route_season_points_insert" ON route_season_points
  FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin'));
CREATE POLICY "route_season_points_update" ON route_season_points
  FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin'));
CREATE POLICY "route_season_points_delete" ON route_season_points
  FOR DELETE TO authenticated
  USING (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin'));

CREATE POLICY "outdoor_route_season_points_select" ON outdoor_route_season_points
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "outdoor_route_season_points_insert" ON outdoor_route_season_points
  FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin'));
CREATE POLICY "outdoor_route_season_points_update" ON outdoor_route_season_points
  FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin'));
CREATE POLICY "outdoor_route_season_points_delete" ON outdoor_route_season_points
  FOR DELETE TO authenticated
  USING (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin'));

-- 2. outdoor 2026 시즌이 아직 없으므로 생성 (이미 있으면 건너뜀)
INSERT INTO rank_seasons (rank_type, year, half, start_month, end_month)
VALUES
  ('outdoor', 2026, 'spring', 1, 6),
  ('outdoor', 2026, 'winter', 7, 12)
ON CONFLICT (rank_type, year, half) DO NOTHING;

-- 3. 기존 routes -> route_season_points 백필 (indoor 2026 하반기로 편입)
INSERT INTO route_season_points (route_id, season_id, rank_point)
SELECT r.id, s.id, r.rank_point
FROM routes r
CROSS JOIN (
  SELECT id FROM rank_seasons WHERE rank_type = 'indoor' AND year = 2026 AND half = 'winter'
) s
WHERE r.rank_point IS NOT NULL;

-- 4. 기존 outdoor_routes -> outdoor_route_season_points 백필 (outdoor 2026 하반기로 편입)
INSERT INTO outdoor_route_season_points (route_id, season_id, rank_point)
SELECT r.id, s.id, r.rank_point
FROM outdoor_routes r
CROSS JOIN (
  SELECT id FROM rank_seasons WHERE rank_type = 'outdoor' AND year = 2026 AND half = 'winter'
) s
WHERE r.rank_point IS NOT NULL;

-- 5. exercise_logs / outdoor_exercise_logs에 season_id 추가 (처음엔 nullable)
ALTER TABLE exercise_logs ADD COLUMN season_id UUID REFERENCES rank_seasons(id) ON DELETE RESTRICT;
ALTER TABLE outdoor_exercise_logs ADD COLUMN season_id UUID REFERENCES rank_seasons(id) ON DELETE RESTRICT;

-- 6. 기존 로그 전체를 현재 활성 시즌으로 백필
UPDATE exercise_logs
SET season_id = (SELECT id FROM rank_seasons WHERE rank_type = 'indoor' AND year = 2026 AND half = 'winter')
WHERE season_id IS NULL;

UPDATE outdoor_exercise_logs
SET season_id = (SELECT id FROM rank_seasons WHERE rank_type = 'outdoor' AND year = 2026 AND half = 'winter')
WHERE season_id IS NULL;

-- 7. 아직 season_id를 채워 넣지 않는 기존 운동일지 작성 코드(ExerciseLogForm.tsx 등)가
--    이 마이그레이션 이후에도 계속 정상 동작하도록, INSERT 시 season_id가 비어있으면
--    logged_at 날짜로 해당 시즌을 자동으로 찾아 채워주는 트리거를 둔다.
--    (2-3에서 운동일지 작성 화면이 season_id를 명시적으로 넘기게 되면, 트리거는
--    "비어있을 때만" 채우므로 충돌 없이 공존한다.)
CREATE OR REPLACE FUNCTION set_exercise_log_season_id()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.season_id IS NULL THEN
    SELECT id INTO NEW.season_id
    FROM rank_seasons
    WHERE rank_type = 'indoor'
      AND year = EXTRACT(YEAR FROM NEW.logged_at)::int
      AND EXTRACT(MONTH FROM NEW.logged_at)::int BETWEEN start_month AND end_month
    LIMIT 1;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

CREATE TRIGGER trg_exercise_logs_set_season
  BEFORE INSERT ON exercise_logs
  FOR EACH ROW EXECUTE FUNCTION set_exercise_log_season_id();

CREATE OR REPLACE FUNCTION set_outdoor_exercise_log_season_id()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.season_id IS NULL THEN
    SELECT id INTO NEW.season_id
    FROM rank_seasons
    WHERE rank_type = 'outdoor'
      AND year = EXTRACT(YEAR FROM NEW.logged_at)::int
      AND EXTRACT(MONTH FROM NEW.logged_at)::int BETWEEN start_month AND end_month
    LIMIT 1;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

CREATE TRIGGER trg_outdoor_exercise_logs_set_season
  BEFORE INSERT ON outdoor_exercise_logs
  FOR EACH ROW EXECUTE FUNCTION set_outdoor_exercise_log_season_id();

-- 8. 백필 + 트리거로 향후 입력도 보장되므로 이제 NOT NULL로 강제
ALTER TABLE exercise_logs ALTER COLUMN season_id SET NOT NULL;
ALTER TABLE outdoor_exercise_logs ALTER COLUMN season_id SET NOT NULL;
```

**주의 (운영상 알아둘 것):** 이 트리거는 `logged_at`이 속하는 연도의 시즌이 `rank_seasons`에 미리 등록돼 있어야 동작한다. 만약 해가 바뀌었는데 관리자가 `/admin/seasons`에서 새 연도를 추가하지 않은 채로 누군가 운동일지를 작성하면, 트리거가 시즌을 못 찾아 `season_id`가 NULL로 남고 NOT NULL 제약 위반으로 INSERT 자체가 실패한다. 이건 버그가 아니라 "연도마다 시즌을 미리 등록해둬야 한다"는 의도된 제약이다.

- [ ] **Step 2 (적용은 컨트롤러가 직접 수행 — 서브에이전트는 하지 않음):** 이 마이그레이션은 프로덕션 DB에 적용해야 의미가 있다. 서브에이전트는 파일만 작성하고, Supabase MCP `apply_migration` 호출이나 `supabase db push`는 절대 실행하지 않는다. 컨트롤러가 사용자 확인 후 별도로 적용한다.

- [ ] **Step 3: 파일만 작성 (git add/commit은 하지 않음 — 컨트롤러가 사용자 지시 후 처리)**

## Context

이 Task는 "랭크 시즌제 2단계" 중 2-1(데이터 모델 마이그레이션)의 유일한 Task다. 1단계에서 `rank_seasons` 테이블과 `/admin/seasons` 화면을 이미 만들었다 (현재 main 브랜치에 있음). 이번엔 암벽문제(`routes`/`outdoor_routes`)와 시즌을 점수 단위로 연결하는 조인 테이블을 추가하고, 운동일지 기록에 시즌을 못박는 작업이다.

**중요한 설계 결정 (왜 이렇게 하는지):**
- `routes`/`outdoor_routes`는 시즌이 바뀌어도 삭제되지 않고 계속 존재한다 — 오직 점수만 시즌별로 다를 수 있다. 그래서 점수를 별도 조인 테이블(`route_season_points`)로 분리했다.
- `routes`와 `outdoor_routes`가 완전히 별개 테이블이라서, 점수 테이블도 하나로 합칠 수 없다 (한 FK 컬럼이 두 테이블 중 어느 쪽을 가리키는지 DB가 보장할 수 없기 때문) — 그래서 `route_season_points`/`outdoor_route_season_points` 둘로 나눴다.
- `routes.rank_point`/`outdoor_routes.rank_point` 컬럼은 **이번에 삭제하지 않는다.** 아직 `/admin/routes`, `/admin/outdoor-routes` 화면이 이 컬럼을 읽고 쓰기 때문에, 지금 삭제하면 빌드가 깨진다. 컬럼 삭제는 2-2(화면 개편)가 끝난 뒤 별도 작업이다.
- `exercise_logs`/`outdoor_exercise_logs`의 `season_id`는 기록 생성 시점의 시즌을 고정해서 저장한다 — 나중에 시즌 정의가 바뀌어도 과거 기록이 가리키는 시즌은 변하지 않는다. 값은 BEFORE INSERT 트리거가 `logged_at` 날짜를 기준으로 자동 채운다 (운동일지 작성 화면 코드를 당장 수정하지 않아도 되게 하려는 조치 — 2-3에서 화면이 명시적으로 넘기게 되면 트리거는 "비어있을 때만" 채우므로 자연히 공존한다).
- `season_id ... ON DELETE RESTRICT`: 이미 점수나 운동기록이 참조하는 시즌은 삭제할 수 없다. 1단계에서 만든 `/admin/seasons`의 "연도 삭제" 버튼은 이제부터 *해당 시즌에 아무 참조도 없을 때만* 실제로 성공하고, 참조가 있으면 Postgres가 에러를 내며 막아준다 — 이건 의도된 동작이다, 버그가 아니다.
- 2026-12-20 기준 DB 상태: `rank_seasons`에 `indoor 2026 상반기(1-6)/하반기(7-12)`만 있고 outdoor는 없다. 그래서 이 마이그레이션이 outdoor 2026 시즌도 함께 만든다. `routes` 50건·`outdoor_routes` 24건 전부 `rank_point` 값이 있으므로(NULL 없음) 백필이 전부 커버한다. `exercise_logs` 870건, `outdoor_exercise_logs` 35건 — 전부 지금 활성 시즌인 "2026 하반기"로 편입된다.
- `routes`, `outdoor_routes` 테이블은 각각 `src/types/database.ts`의 `Route`/`OutdoorRoute` interface와 매핑되며 현재 `rank_point: number | null`(Route)과 `rank_point: number`(OutdoorRoute, NOT NULL)로 정의되어 있다 — 이번 마이그레이션에서는 바꾸지 않는다.
- 이 테이블들의 RLS 정책은 기존 `rank_seasons`(`supabase/migrations/039_create_rank_seasons.sql`), `outdoor_routes`(`supabase/migrations/030_create_outdoor_routes.sql`)와 동일한 패턴(`EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin')`)을 그대로 따른다.

Work from `/Users/han/thebestclimbing`. 현재 브랜치는 `main` — **main에서 바로 작업하지 말고, 먼저 `git checkout -b feat/rank-season-phase2-data-model`로 새 브랜치를 만든 뒤 작업한다.**

## Before You Begin

질문이 있으면 지금 하라. 특히 아래는 이미 결정된 사항이니 다시 묻지 말고 그대로 따르라:
- `rank_point` 컬럼 삭제하지 않음 (의도적)
- 마이그레이션을 실제로 DB에 적용하는 것은 네 역할이 아님 (파일만 작성)
- git commit도 네 역할이 아님 (파일만 작성, 스테이징도 하지 않음)

## Your Job

1. `git checkout -b feat/rank-season-phase2-data-model` 로 브랜치 생성
2. 위 SQL을 그대로 `supabase/migrations/040_route_season_points_and_log_season.sql`에 작성
3. 파일 내용이 정확히 일치하는지 다시 읽어서 확인
4. **DB에 적용하지 않는다. git add/commit도 하지 않는다.**
5. Self-review
6. 보고

## Report Format

When done, report:
- **Status:** DONE | DONE_WITH_CONCERNS | BLOCKED | NEEDS_CONTEXT
- 생성한 파일 경로
- Self-review findings (있다면)
- 우려사항 (있다면)

---

### Task 2: TypeScript 타입 추가 (`src/types/database.ts`)

**Files:**
- Modify: `src/types/database.ts`

- [ ] **Step 1: `RouteSeasonPoint`, `OutdoorRouteSeasonPoint` interface 추가**

`RankSeason` interface(현재 187-196줄) 바로 다음에 추가:

```ts
export interface RouteSeasonPoint {
  id: string;
  route_id: string;
  season_id: string;
  rank_point: number;
  created_at: string;
  updated_at: string;
}

export interface OutdoorRouteSeasonPoint {
  id: string;
  route_id: string;
  season_id: string;
  rank_point: number;
  created_at: string;
  updated_at: string;
}
```

- [ ] **Step 2: `ExerciseLog`, `OutdoorExerciseLog` interface에 `season_id` 추가**

`OutdoorExerciseLog` interface(현재 62-76줄)에서:

```ts
export interface OutdoorExerciseLog {
  id: string;
  profile_id: string;
  outdoor_route_id: string;
  progress_clip_count: number;
  attempt_count: number;
  is_completed: boolean;
  completion_requested: boolean;
  is_round_trip: boolean;
  round_trip_count: number;
  logged_at: string;
  memo: string | null;
  created_at: string;
  updated_at: string;
}
```

을 아래로 교체 (`season_id: string;` 한 줄 추가):

```ts
export interface OutdoorExerciseLog {
  id: string;
  profile_id: string;
  outdoor_route_id: string;
  season_id: string;
  progress_clip_count: number;
  attempt_count: number;
  is_completed: boolean;
  completion_requested: boolean;
  is_round_trip: boolean;
  round_trip_count: number;
  logged_at: string;
  memo: string | null;
  created_at: string;
  updated_at: string;
}
```

`ExerciseLog` interface(현재 90-103줄)에서:

```ts
export interface ExerciseLog {
  id: string;
  profile_id: string;
  route_id: string;
  progress_hold_count: number;
  attempt_count: number;
  is_completed: boolean;
  is_round_trip: boolean;
  round_trip_count: number;
  logged_at: string;
  memo: string | null;
  created_at: string;
  updated_at: string;
}
```

을 아래로 교체 (`season_id: string;` 한 줄 추가):

```ts
export interface ExerciseLog {
  id: string;
  profile_id: string;
  route_id: string;
  season_id: string;
  progress_hold_count: number;
  attempt_count: number;
  is_completed: boolean;
  is_round_trip: boolean;
  round_trip_count: number;
  logged_at: string;
  memo: string | null;
  created_at: string;
  updated_at: string;
}
```

- [ ] **Step 3: `Database` 제네릭의 `Tables`에 매핑 추가**

`rank_seasons: { ... };` 줄(현재 216번째 줄) 바로 다음에 추가:

```ts
      route_season_points: { Row: RouteSeasonPoint; Insert: Omit<RouteSeasonPoint, "id" | "created_at" | "updated_at">; Update: Partial<RouteSeasonPoint> };
      outdoor_route_season_points: { Row: OutdoorRouteSeasonPoint; Insert: Omit<OutdoorRouteSeasonPoint, "id" | "created_at" | "updated_at">; Update: Partial<OutdoorRouteSeasonPoint> };
      exercise_logs: { Row: ExerciseLog; Insert: Omit<ExerciseLog, "id" | "created_at" | "updated_at" | "season_id"> & { season_id?: string }; Update: Partial<ExerciseLog> };
      outdoor_exercise_logs: { Row: OutdoorExerciseLog; Insert: Omit<OutdoorExerciseLog, "id" | "created_at" | "updated_at" | "season_id"> & { season_id?: string }; Update: Partial<OutdoorExerciseLog> };
```

위 두 줄(`exercise_logs:`, `outdoor_exercise_logs:`)은 이미 파일에 존재하는 줄을 **교체**하는 것이다 (새로 추가하는 게 아님) — 기존 줄을 찾아서 이 내용으로 바꿔라. `route_season_points`/`outdoor_route_season_points`만 새로 추가한다.

**왜 `Insert`에서만 `season_id`를 옵셔널로 만드는가:** Task 1의 마이그레이션이 `exercise_logs`/`outdoor_exercise_logs`에 `BEFORE INSERT` 트리거를 달아서, INSERT 시 `season_id`가 비어있으면 `logged_at` 날짜로 알아서 채워준다. 즉 DB 입장에서는 클라이언트가 `season_id`를 안 보내도 된다. 그런데 `Insert` 타입을 그냥 `Omit<ExerciseLog, "id"|"created_at"|"updated_at">`로만 두면 `season_id`가 여전히 필수 필드로 남아서, 기존 `ExerciseLogForm.tsx`/`OutdoorExerciseLogForm.tsx`의 `.insert({...})` 호출이 **타입 에러**를 낸다 (실제 DB 동작은 멀쩡한데 타입만 틀어지는 상황). 그래서 `Insert` 타입에서만 `season_id`를 `?`(옵셔널)로 바꿔서, `Row`는 정확하게(`season_id: string`, 항상 값 있음) 유지하면서 `Insert`는 기존 코드가 그대로 컴파일되게 한다.

- [ ] **Step 4: 검증**

Run: `npm run lint`
Expected: 기존 경고(`events/[id]/page.tsx`의 `isDone` unused) 외 에러 없음.

Run: `npm run build`
Expected: 빌드 성공, 새로운 타입 에러 없음. (Step 3의 `Insert` 타입 수정 덕분에 `ExerciseLogForm.tsx` 등 기존 insert 코드는 수정 없이 그대로 통과해야 한다. 만약 그래도 빌드가 깨지면, 예상 못한 곳에서 `season_id`를 직접 읽거나 쓰는 코드가 있다는 뜻이니 — 고치려 하지 말고 에러 메시지 전체와 함께 BLOCKED로 보고하라.)

- [ ] **Step 5: 파일만 작성 (git add/commit은 하지 않음)**

## Context

Task 1에서 만든 `route_season_points`, `outdoor_route_season_points` 테이블과 `exercise_logs.season_id`/`outdoor_exercise_logs.season_id` 컬럼에 대응하는 TypeScript 타입을 추가하는 작업이다. `RankSeason`/`RankType`/`SeasonHalf` 타입은 이미 이 파일에 있다 (1단계에서 추가, `src/types/database.ts:20-21`, `187-196`).

Task 1의 마이그레이션은 `exercise_logs`/`outdoor_exercise_logs`에 `season_id`를 NOT NULL로 추가하면서, INSERT 시 비어있으면 `logged_at` 기준으로 자동 채우는 DB 트리거도 함께 만든다. 그래서 기존 운동일지 작성 코드(`ExerciseLogForm.tsx` 등)는 수정할 필요가 없다 — 단, 위 Step 3처럼 `Insert` 타입에서 `season_id`를 옵셔널로 바꿔줘야 그 코드가 타입 에러 없이 컴파일된다. 이 부분을 빠뜨리면 빌드가 깨지니 Step 3을 정확히 따르는 게 중요하다.

Work from `/Users/han/thebestclimbing`. **Task 1에서 만든 브랜치(`feat/rank-season-phase2-data-model`)에서 이어서 작업한다** (이미 체크아웃되어 있을 것).

## Before You Begin

질문이 있으면 지금 하라.

## Your Job

1. 위 4단계 편집을 정확히 수행 (Step 3의 `exercise_logs`/`outdoor_exercise_logs` 매핑 교체 포함)
2. `npm run lint`, `npm run build` 실행
3. 둘 다 에러 없이 통과해야 한다. 깨지면 원인 전체를 포함해서 보고.
4. **git add/commit은 하지 않는다.**
5. Self-review
6. 보고

## Report Format

When done, report:
- **Status:** DONE | DONE_WITH_CONCERNS | BLOCKED | NEEDS_CONTEXT
- lint/build 결과 요약 (빌드 에러가 있다면 에러 메시지 전체)
- 변경한 파일
- Self-review findings
- 우려사항

---

### Task 3: 마이그레이션 적용 + 검증 (컨트롤러 직접 수행, 서브에이전트 아님)

**Files:** 없음 (DB 작업 + SQL 검증 전용)

이 Task는 서브에이전트에게 위임하지 않는다. 컨트롤러(메인 세션)가 직접 수행한다.

- [ ] **Step 1: 사용자에게 프로덕션 적용 여부 확인**
- [ ] **Step 2: 승인되면 Supabase MCP `apply_migration`으로 `040_route_season_points_and_log_season.sql` 내용 적용**
- [ ] **Step 3: SQL로 결과 검증**

```sql
SELECT
  (SELECT count(*) FROM route_season_points) AS route_points,
  (SELECT count(*) FROM routes) AS routes,
  (SELECT count(*) FROM outdoor_route_season_points) AS outdoor_route_points,
  (SELECT count(*) FROM outdoor_routes) AS outdoor_routes,
  (SELECT count(*) FROM exercise_logs WHERE season_id IS NULL) AS exercise_logs_null_season,
  (SELECT count(*) FROM outdoor_exercise_logs WHERE season_id IS NULL) AS outdoor_exercise_logs_null_season,
  (SELECT count(*) FROM rank_seasons WHERE rank_type = 'outdoor') AS outdoor_seasons;
```

Expected: `route_points == routes` (50=50), `outdoor_route_points == outdoor_routes` (24=24), 두 `*_null_season` 값 모두 0, `outdoor_seasons` = 2.

- [ ] **Step 4: 시즌 삭제 보호(ON DELETE RESTRICT) 동작 확인**

```sql
DO $$
DECLARE
  target_id UUID;
BEGIN
  SELECT id INTO target_id FROM rank_seasons WHERE rank_type = 'indoor' AND year = 2026 AND half = 'winter';
  BEGIN
    DELETE FROM rank_seasons WHERE id = target_id;
    RAISE NOTICE 'RESTRICT_CHECK: FAILED (should have raised)';
  EXCEPTION WHEN foreign_key_violation THEN
    RAISE NOTICE 'RESTRICT_CHECK: OK (foreign_key_violation raised as expected)';
  END;
END $$;
```

(참고 체크 쿼리라 `RAISE NOTICE`는 MCP 응답에 보이지 않을 수 있다 — 핵심은 `DELETE`가 실제로 반영되지 않았는지이므로, 이 DO 블록 실행 후 다시 `SELECT count(*) FROM rank_seasons WHERE rank_type='indoor' AND year=2026 AND half='winter';`로 1건 그대로 있는지 확인한다.)

- [ ] **Step 5: `npm run build` 재실행 — 마이그레이션 적용 후에도 기존 화면들이 멀쩡한지 최종 확인**

## Report Format

컨트롤러가 사용자에게 직접 보고: 백필 건수 일치 여부, RESTRICT 동작 확인 결과, 빌드 결과.
