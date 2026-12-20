# 랭크 시즌 관리 — 1단계: 시즌 마스터 데이터 관리 화면

## 배경

센터(실내) 랭크와 외벽 랭크를 시즌제로 운영하고 싶다. 시즌은 "연도 + 반기"로 구성하며, 상반기를 `spring`, 하반기를 `winter`로 명명한다. 실제 월 범위는 기본값이 상반기 1~6월, 하반기 7~12월이지만, 시즌마다(연도별로) 관리자가 직접 수정할 수 있어야 한다.

현재 `routes`(실내 암벽문제), `outdoor_routes`(외벽문제)에는 시즌 개념이 전혀 없고, `src/lib/rank-point-leaders.ts` / `src/lib/outdoor-rank-point-leaders.ts`는 `exercise_logs` / `outdoor_exercise_logs` 전체 기간을 누적 집계한다. 시즌제가 도입되면 기존 랭크·문제 데이터에도 연도+시즌을 붙이는 마이그레이션이 필요하지만, 이번 작업은 **그 전 단계로 시즌 마스터 데이터를 관리하는 관리자 화면만** 구축한다.

## 범위

**포함:**
- `rank_seasons` 테이블 신설
- `/admin/seasons` 관리자 화면 (실내/외벽 탭, 연도별 시즌 목록·월범위 수정·연도 추가/삭제)
- 관련 API 라우트 (CRUD)

**제외 (2단계 이후):**
- `routes` / `outdoor_routes` / `exercise_logs` / `outdoor_exercise_logs`에 시즌 FK 연결
- 랭킹 집계 로직(`rank-point-leaders.ts` 등)의 시즌별 필터링
- 기존 데이터에 대한 시즌 매핑 마이그레이션

## 데이터 모델

```sql
CREATE TABLE rank_seasons (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  rank_type TEXT NOT NULL CHECK (rank_type IN ('indoor', 'outdoor')),
  year INTEGER NOT NULL,
  half TEXT NOT NULL CHECK (half IN ('spring', 'winter')),
  start_month INTEGER NOT NULL CHECK (start_month BETWEEN 1 AND 12),
  end_month INTEGER NOT NULL CHECK (end_month BETWEEN 1 AND 12),
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  UNIQUE (rank_type, year, half)
);

ALTER TABLE rank_seasons ENABLE ROW LEVEL SECURITY;
-- SELECT: authenticated 전체 허용
-- INSERT/UPDATE/DELETE: profiles.role = 'admin'만 허용 (기존 admin 테이블들과 동일 패턴)
```

- `rank_type`으로 실내/외벽을 독립 관리 (완전히 분리된 시즌 타임라인, 월범위도 서로 다를 수 있음)
- `(rank_type, year, half)` 유니크 제약으로 중복 생성 방지
- `start_month`/`end_month`는 애플리케이션 레벨에서 `1 <= start_month <= end_month <= 12` 검증 (연도를 넘어가는 반기는 없다고 가정)
- 같은 연도 내 spring/winter 월범위가 겹치면 저장 거부 (애플리케이션 레벨 검증)

## 연도/시즌 생성 규칙

- 연도당 시즌은 항상 `spring`, `winter` 2개로 고정. 관리자가 개별 시즌을 추가/삭제하는 기능은 없음.
- "연도 추가" 액션 1회로 spring(기본 1~6월), winter(기본 7~12월) 2개 row를 함께 생성.
  - 다음 생성될 연도 = 해당 `rank_type`의 현재 최대 연도 + 1 (목록이 비어있으면 올해)
- 연도 삭제는 해당 `rank_type`의 **최대 연도일 때만** 허용 (spring+winter 2건 함께 삭제). 중간 연도는 삭제 불가 — 데이터 정합성(향후 routes/exercise_logs가 참조할 수 있음을 대비) 유지를 위함.
- `year`/`half`/`rank_type`은 생성 후 수정 불가. 수정 가능한 필드는 `start_month`, `end_month`뿐.

## 관리자 화면 (`/admin/seasons`)

- 상단 탭: **실내 / 외벽** (쿼리 파라미터 `?type=indoor|outdoor`, 기본값 `indoor`)
- 연도 내림차순 리스트. 각 연도 아래 spring/winter 두 행을 카드로 표시
  - 라벨: "상반기(spring)", "하반기(winter)" + 현재 설정된 시작월~끝월
  - 시작월/끝월은 `<select>`로 인라인 수정 후 저장 버튼
  - 오늘 날짜가 해당 월범위에 속하면 "진행중" 뱃지 표시 (서버에서 현재 날짜 기준 계산)
- "연도 추가" 버튼: 다음 연도의 spring/winter 2건을 기본 월범위로 생성
- "연도 삭제" 버튼: 최대 연도에서만 노출, 확인 다이얼로그 후 2건 함께 삭제
- 기존 `/admin` 하위 메뉴(`routes`, `outdoor-routes` 등)와 동일한 레이아웃/스타일 패턴을 따름

## API 라우트

| 메서드 | 경로 | 설명 |
|---|---|---|
| GET | `/api/admin/seasons?type=indoor\|outdoor` | 연도별 시즌 목록 + 오늘 기준 활성 시즌 여부 포함 |
| POST | `/api/admin/seasons` | `{ rank_type }` → 다음 연도 spring/winter 2건 생성 |
| PATCH | `/api/admin/seasons/:id` | `{ start_month, end_month }`만 수정 |
| DELETE | `/api/admin/seasons/:year?rank_type=indoor\|outdoor` | 최대 연도일 때만 허용, 2건 함께 삭제 |

- 모든 쓰기 API는 기존 admin API들과 동일하게 `profiles.role = 'admin'` 체크 후 admin client 사용
- 월범위 검증(`1<=start<=end<=12`, spring/winter 비중첩)은 API 레벨에서 수행, 위반 시 400 반환

## 테스트 관점

- 연도 추가 시 spring/winter 기본값(1~6, 7~12)이 올바르게 생성되는지
- 월범위 수정 시 검증 규칙(역전, 중첩) 위반을 거부하는지
- 최대 연도가 아닌 연도 삭제 요청이 거부되는지
- 실내/외벽 탭이 서로 다른 데이터를 보여주는지
- admin이 아닌 사용자의 쓰기 요청이 차단되는지
