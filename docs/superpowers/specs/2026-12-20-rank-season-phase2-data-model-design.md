# 랭크 시즌제 2단계 — 2-1: 데이터 모델 마이그레이션

## 배경

1단계(`docs/superpowers/specs/2026-12-20-rank-season-design.md`)에서 `rank_seasons`(연도+상/하반기, 월범위) 마스터 데이터와 관리 화면(`/admin/seasons`)을 만들었다. 이제 실제로 암벽문제·운동일지·랭킹이 시즌과 연결되도록 하는 2단계를 시작한다.

2단계는 범위가 넓어 아래 4개 하위 작업으로 나눈다. 이 문서는 그중 **2-1(데이터 모델 마이그레이션)**만 다룬다.

1. **2-1 데이터 모델 마이그레이션** (이 문서)
2. 2-2 관리자 암벽문제관리 화면의 시즌화 (`/admin/routes`, `/admin/outdoor-routes`)
3. 2-3 운동일지 작성화면의 시즌 연동
4. 2-4 랭킹/통계/메인 화면의 시즌 필터·선택 UI

## 핵심 결정 사항

- **문제(route)는 시즌을 넘어 계속 유지**된다. 시즌마다 달라지는 것은 점수뿐이다 (홀드 교체 주기와 무관하게, 같은 문제를 여러 시즌에 걸쳐 재사용 가능).
- 문제가 특정 시즌에 "활성화"되어 있는지는 **그 시즌에 대한 점수 row 존재 여부**로 판단한다. 별도의 활성/비활성 플래그는 두지 않는다.
- 운동일지(`exercise_logs`/`outdoor_exercise_logs`)의 완등 기록은 **기록 생성 시점에 `season_id`를 명시적으로 저장**한다. 이후 시즌 정의가 바뀌어도 과거 기록의 소속 시즌은 바뀌지 않는다.
- 시즌제 도입 이전부터 쌓인 기존 기록은 **현재 활성 시즌(2026 하반기)에 편입**한다. 기존 누적 점수가 그대로 이번 시즌 점수로 이어진다.
- 점수의 유일한 출처는 궁극적으로 `route_season_points`/`outdoor_route_season_points`가 된다. 다만 **`routes.rank_point`/`outdoor_routes.rank_point` 컬럼 삭제는 2-2(관리자 화면 개편)가 끝난 뒤로 미룬다** — 지금 삭제하면 아직 `rank_point`를 읽고 쓰는 `/admin/routes`, `/admin/outdoor-routes` 화면이 즉시 빌드 에러를 일으키기 때문이다. 각 하위 작업은 그 자체로 동작하는 결과물을 내야 하므로, 2-1에서는 새 테이블을 추가만 하고 기존 컬럼은 그대로 둔다 (읽기 전용 레거시로 당분간 공존).
- `routes`와 `outdoor_routes`가 원래 별도 테이블인 것과 동일하게, 점수 조인 테이블도 `route_season_points`/`outdoor_route_season_points`로 분리한다 (하나의 테이블에서 두 종류의 FK 대상을 가리킬 수 없으므로).

## 데이터 모델

```sql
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
```

- `route_id`의 `ON DELETE CASCADE`: 문제 자체를 삭제하면 그 문제의 모든 시즌 점수도 함께 삭제 (기존 `OutdoorRouteDeleteButton` 등 삭제 동작과 자연스럽게 맞물림)
- `season_id`의 `ON DELETE RESTRICT`: 이미 점수가 매겨진 시즌은 삭제할 수 없음 — 1단계에서 만든 "최신 연도 삭제" 기능이 이제부터는 *해당 시즌에 아무 점수/기록도 없을 때만* 실제로 성공하고, 참조가 있으면 DB가 에러를 내며 막아준다
- `season.rank_type`이 'indoor'인 시즌만 `route_season_points`에, 'outdoor'인 시즌만 `outdoor_route_season_points`에 연결되어야 하는데, 이건 polymorphic 체크라 DB 레벨 CHECK로 강제하지 않고 애플리케이션(2-2 단계의 관리자 화면)에서 보장한다 — 1단계의 시즌 월범위 겹침 검증과 동일하게 애플리케이션 레벨 검증 방식을 따른다.
- RLS: SELECT는 authenticated 전체 허용, INSERT/UPDATE/DELETE는 `profiles.role='admin'`만 허용 (기존 `rank_seasons`/`outdoor_routes`와 동일한 패턴)

**기존 테이블 변경:**

```sql
ALTER TABLE exercise_logs ADD COLUMN season_id UUID REFERENCES rank_seasons(id) ON DELETE RESTRICT;
ALTER TABLE outdoor_exercise_logs ADD COLUMN season_id UUID REFERENCES rank_seasons(id) ON DELETE RESTRICT;
-- 백필 후 NOT NULL로 변경 (아래 절차 참고)
```

`routes.rank_point`/`outdoor_routes.rank_point` 컬럼 삭제는 이번 마이그레이션에 포함하지 않는다 (2-2 완료 후 별도 마이그레이션으로 처리).

## 백필 절차 (하나의 마이그레이션 트랜잭션 안에서 순서대로)

1. `rank_seasons`에 outdoor용 2026년 시즌이 아직 없으므로 생성: `(outdoor, 2026, spring, 1, 6)`, `(outdoor, 2026, winter, 7, 12)`
2. 기존 모든 `routes` 각각에 대해 `route_season_points`에 `(route_id, <indoor 2026 하반기 season_id>, 기존 rank_point값)` 삽입
3. 기존 모든 `outdoor_routes` 각각에 대해 `outdoor_route_season_points`에 `(route_id, <outdoor 2026 하반기 season_id>, 기존 rank_point값)` 삽입
4. 기존 모든 `exercise_logs.season_id` = `<indoor 2026 하반기 season_id>`로 UPDATE
5. 기존 모든 `outdoor_exercise_logs.season_id` = `<outdoor 2026 하반기 season_id>`로 UPDATE
6. `exercise_logs.season_id`, `outdoor_exercise_logs.season_id`를 `NOT NULL`로 변경

(참고: 현재 DB에는 이미 `rank_seasons`에 `indoor 2026 상반기(1~6)/하반기(7~12)` row가 1단계 테스트 중 생성되어 있음 — "2026 하반기"의 실제 `id`를 조회해서 위 백필에 사용한다.)

## 타입 변경 (`src/types/database.ts`)

- `Route`, `OutdoorRoute` interface는 그대로 유지 (`rank_point` 필드 포함, 2-2 완료 후 제거 예정)
- `ExerciseLog`, `OutdoorExerciseLog` interface에 `season_id: string` 필드 추가
- 신규 `RouteSeasonPoint`, `OutdoorRouteSeasonPoint` interface 추가 (`id, route_id, season_id, rank_point, created_at, updated_at`)
- `Database` 제네릭의 `Tables`에 `route_season_points`, `outdoor_route_season_points` 매핑 추가

## 이번 작업에서 하지 않는 것 (2-2~2-4로 분리)

- `/admin/routes`, `/admin/outdoor-routes` 화면에서 시즌별 점수를 입력/수정하는 UI — 지금은 새 테이블만 추가하고 백필만 하므로, 이 화면들은 당분간 여전히 (곧 레거시가 될) `rank_point` 컬럼을 그대로 쓴다. 빌드는 깨지지 않지만 신규로 등록하는 문제는 2-2 전까지 새 시즌 점수 테이블에 반영되지 않는다 — 그래서 2-1 다음에는 되도록 빠르게 2-2를 이어서 진행한다.
- `routes.rank_point`/`outdoor_routes.rank_point` 컬럼 삭제 (2-2 완료 후)
- 운동일지 작성 화면에서 "현재 시즌 문제만 선택 가능"하게 제한하는 로직
- `rank-point-leaders.ts`/`outdoor-rank-point-leaders.ts`를 시즌별로 필터링하는 로직 변경
- 메인/통계 화면에 시즌 선택 UI 추가

## 테스트 관점

- 마이그레이션 적용 후 `routes`/`outdoor_routes` 개수만큼 `route_season_points`/`outdoor_route_season_points`가 생성됐는지 (1:1 매칭, 점수값 동일)
- `exercise_logs`/`outdoor_exercise_logs` 전체 row가 `season_id`를 가지는지 (NULL 없음)
- 이미 점수가 매겨진 시즌을 `/admin/seasons`에서 삭제 시도하면 DB 에러로 막히는지
- 마이그레이션 적용 후에도 `/admin/routes`, `/admin/outdoor-routes`, 기존 랭킹 화면들이 평소대로 빌드·동작하는지 (이번 작업은 순수 추가이므로 기존 기능이 깨지면 안 됨)
