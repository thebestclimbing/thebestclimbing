# 랭크 시즌제 2-2: 관리자 암벽문제관리 화면 시즌화

## 배경

2-1(`docs/superpowers/specs/2026-12-20-rank-season-phase2-data-model-design.md`, 완료됨)에서 `route_season_points`/`outdoor_route_season_points` 테이블을 만들고 기존 데이터를 현재 활성 시즌으로 백필했다. 하지만 `/admin/routes`, `/admin/outdoor-routes` 화면은 아직 옛날 그대로 `routes.rank_point`/`outdoor_routes.rank_point`를 읽고 쓰는 중이다 (2-1에서 의도적으로 보존해둔 상태). 이번 2-2에서 이 두 화면을 시즌 기반으로 바꾼다 (컬럼 제거는 2-4 이후로 미룸 — 아래 참고).

`routes`/`outdoor_routes`는 2-1에서 확정한 대로 시즌이 바뀌어도 계속 유지되는 엔티티다. 점수만 시즌별로 `route_season_points`/`outdoor_route_season_points`에 따로 저장된다.

## 핵심 결정 사항

- **삭제 동작 분리**: "이번 시즌에서 제외"(흔함, 기본 동작 — 해당 시즌의 점수 row만 삭제, 문제·다른 시즌 기록은 그대로)와 "완전삭제"(드묾, 신중하게 — 문제 자체와 모든 시즌의 점수를 영구 삭제)를 별도 버튼으로 둔다.
- **완전삭제는 운동일지가 하나라도 있으면 막는다**: 현재 `exercise_logs.route_id`/`outdoor_exercise_logs.outdoor_route_id`는 `ON DELETE CASCADE`로 걸려있어서(`supabase/migrations/001_initial_schema.sql`, `033_create_outdoor_exercise_logs.sql`), 지금 그대로 문제를 삭제하면 그 문제를 완등했던 모든 회원의 운동일지 기록(역대 모든 시즌 포함)까지 같이 사라진다 — 시즌별 데이터 보존 요구사항과 정면 충돌한다. 그래서 이 FK를 `ON DELETE RESTRICT`로 바꾸는 마이그레이션을 2-2에 포함한다. 바뀐 뒤에는 운동일지가 하나라도 참조 중인 문제는 완전삭제가 DB 레벨에서 막히고, 관리자는 "이번 시즌에서 제외"만 쓸 수 있다.
- **기존 문제 재사용**: 지난 시즌에 있던 문제를 이번 시즌에 다시 쓰고 싶으면, "이번 시즌에 없는 기존 문제" 목록에서 검색해서 선택하고 점수를 입력하는 방식으로 추가한다 (새 `routes` row를 만들지 않고 `route_season_points` row만 추가).
- **화면 분리**: 시즌별 점수는 목록 페이지에서 인라인으로 입력/수정. 문제 자체의 속성(암벽구분·난이도·이름·홀드수 등)은 기존처럼 `[id]/edit` 페이지에서 수정하되, 거기엔 더 이상 점수 입력란을 두지 않는다 (점수는 시즌마다 다르므로 문제 속성 수정 화면과 분리).

## 화면 설계 (`/admin/routes`, `/admin/outdoor-routes` — 동일 패턴, 실내/외벽 각각 구현)

### 목록 페이지
- 상단: 시즌 선택 드롭다운 (연도+상/하반기, 예: "2026 하반기"). 기본값은 오늘 날짜 기준 현재 활성 시즌. `rank_seasons`를 연도 내림차순으로 조회해서 옵션 구성.
- 목록: 선택된 시즌에 대응하는 `route_season_points`(또는 `outdoor_route_season_points`)가 있는 문제만 표시. 각 행:
  - 문제 속성 표시 (기존과 동일 — 암벽구분/난이도/이름/홀드수, 외벽은 위치/암벽구분/난이도/홀드색상/클립수)
  - 점수 입력칸 (현재 선택된 시즌의 `rank_point`) + 저장 버튼 — 인라인 수정, 저장 시 `route_season_points.rank_point` UPDATE
  - "이번 시즌에서 제외" 버튼 — confirm 후 해당 `route_season_points` row만 DELETE
  - "수정" 링크 → `[id]/edit` (문제 속성 수정)
- "새 문제 등록" 폼 (기존 `RouteForm.tsx`/`OutdoorRouteForm.tsx` 자리): 기존과 동일한 입력 필드 + 점수 입력. 제출 시 `routes`(또는 `outdoor_routes`) insert → 반환된 id로 현재 선택 시즌의 `route_season_points` insert, 2단계 모두 성공해야 완료.
- "기존 문제를 이번 시즌에 추가" 섹션: 검색 입력(이름 또는 속성으로 필터) → 현재 시즌에 아직 점수가 없는 기존 문제 목록에서 선택 → 점수 입력 → `route_season_points` insert만 수행.

### `[id]/edit` 페이지
- 문제 속성만 수정 (암벽구분/난이도/이름/홀드수, 외벽은 위치/암벽구분/난이도/홀드색상/클립수). 점수 입력란 제거.
- "문제 완전삭제" 버튼 — 강한 확인 문구("이 문제와 관련된 모든 시즌의 점수 기록이 영구 삭제되며 되돌릴 수 없습니다")와 함께 `routes`(또는 `outdoor_routes`) DELETE 시도. `route_season_points`/`outdoor_route_season_points`는 `ON DELETE CASCADE`라 함께 삭제된다. 단, 운동일지(`exercise_logs`/`outdoor_exercise_logs`)가 이 문제를 하나라도 참조 중이면 (아래 "FK 제약 변경"에 의해) DB가 삭제 자체를 거부한다 — 이때 화면에 "운동일지 기록이 있어 삭제할 수 없습니다. '이번 시즌에서 제외'를 사용하세요" 같은 에러 메시지를 보여준다.

### FK 제약 변경 (2-2에 포함되는 마이그레이션)

```sql
ALTER TABLE exercise_logs DROP CONSTRAINT exercise_logs_route_id_fkey;
ALTER TABLE exercise_logs ADD CONSTRAINT exercise_logs_route_id_fkey
  FOREIGN KEY (route_id) REFERENCES routes(id) ON DELETE RESTRICT;

ALTER TABLE outdoor_exercise_logs DROP CONSTRAINT outdoor_exercise_logs_outdoor_route_id_fkey;
ALTER TABLE outdoor_exercise_logs ADD CONSTRAINT outdoor_exercise_logs_outdoor_route_id_fkey
  FOREIGN KEY (outdoor_route_id) REFERENCES outdoor_routes(id) ON DELETE RESTRICT;
```

(실제 제약 이름은 DB에서 `exercise_logs_route_id_fkey`/`outdoor_exercise_logs_outdoor_route_id_fkey`로 확인됨 — Postgres 기본 명명 규칙 그대로.)

## `rank_point` 컬럼 제거는 이번 작업 범위가 아님

당초에는 화면이 전부 바뀐 뒤 바로 `rank_point` 컬럼을 지우려 했으나, `src/lib/rank-point-leaders.ts`/`outdoor-rank-point-leaders.ts`(메인 화면 센터랭크/외벽랭크 위젯, `/statistics/ranking` 등), `src/app/member/page.tsx`, `src/app/api/profiles/[profileId]/completed-routes(-outdoor-routes)/route.ts`가 여전히 `routes.rank_point`/`outdoor_routes.rank_point`를 직접 읽고 있다 — 이건 2-4(랭킹/통계 화면 시즌화) 범위다. 그래서 컬럼 제거는 2-4가 이 코드들을 전부 옮긴 뒤로 미룬다. 이번 2-2가 끝나도 `rank_point` 컬럼은 "아무도 안 쓰지만 존재하는" 상태로 당분간 남는다 (의도된 상태).

## 이번 작업에서 하지 않는 것 (2-3, 2-4로 분리)

- 운동일지 작성 화면에서 "현재 시즌 문제만 선택 가능"하게 제한하는 로직 (2-3)
- `rank-point-leaders.ts`/`outdoor-rank-point-leaders.ts`를 시즌별로 필터링하는 로직 변경, `member/page.tsx`·`completed-routes` API의 `rank_point` 의존 제거 (2-4)
- 메인/통계 화면에 시즌 선택 UI 추가 (2-4)
- `src/app/statistics/route-completions/`, `route-holds/`, `member-completions/` 등 기존 통계 화면의 시즌화 (2-4 범위에 포함 여부는 2-4 브레인스토밍 때 재확인)
- `routes.rank_point`/`outdoor_routes.rank_point` 컬럼 제거 (2-4 완료 후)

## 테스트 관점

- 시즌 드롭다운에서 과거 시즌을 선택하면 그 시즌에 등록됐던 문제 목록(점수 포함)만 보이는지
- 새 문제 등록 시 `routes`와 `route_season_points`가 함께 생성되는지, 둘 중 하나라도 실패하면 사용자에게 에러가 보이는지
- 기존 문제를 검색해서 새 시즌에 추가하면 `routes` row는 늘지 않고 `route_season_points`만 늘어나는지
- "이번 시즌에서 제외"가 해당 시즌 점수만 지우고 문제 자체·다른 시즌 기록은 그대로인지
- "문제 완전삭제"가 모든 시즌의 점수까지 지우는지 (운동일지가 참조 중이면 적절히 실패/에러 표시되는지)
- admin이 아닌 사용자의 쓰기 요청이 기존 RLS로 차단되는지 (새 코드 경로 포함)
- 이번 작업 완료 후에도 메인 화면 센터랭크/외벽랭크 위젯, `/statistics/ranking`, `/member` 페이지가 그대로 정상 동작하는지 (아직 옛 `rank_point` 컬럼을 읽는 레거시 코드이므로 영향 없어야 함)
