# 스피드 클라이밍 미니게임 웹 이식 설계

## 배경

`/Users/han/Downloads/스피드 클라이밍` 폴더에 있는 로컬 파이썬 프로젝트를 체육관 웹사이트(thebestclimbing)에 이식한다. 원본은 "파이썬 게임"이 아니라, 실제 게임 로직·렌더링·배경음악은 전부 클라이언트 JS(`public/game.js`, `public/bgm.js`, Canvas + WebAudio)로 짜여 있고, Python(`server.py`)은 다음 세 가지 역할만 한다.

1. 정적 파일 서빙
2. 대형화면(host)과 휴대폰 컨트롤러(pad) 사이의 입력 중계 (자체 구현 WebSocket 서버)
3. 플레이 기록 저장 (로컬 CSV/JSONL 파일)

오프라인 매장 설치형 구조라, 휴대폰은 QR코드를 찍어 들어와 "버튼 하나"로 조작하는 컨트롤러 역할만 하고, 실제 레이스 화면은 큰 화면(PC/모니터)에서만 보인다. 이 구조와 기본 조작·판정 규칙은 그대로 가져가되, 서버 역할(②, ③)만 이 사이트의 인프라(Next.js + Supabase)에 맞게 재구현한다.

## 범위

### 포함

- 체육관에 설치된 **키오스크용 모니터/TV 한 대**(로그인 불필요, `/attendance` 키오스크와 같은 성격)에서 게임 큰 화면을 띄우는 페이지
- 회원이 **각자 자기 휴대폰으로 QR을 찍어** 로그인 후 컨트롤러로 참여하는 페이지
- 참여자의 기존 Supabase 로그인(프로필)과 연계된 랭킹/기록 저장
- 원본 게임의 조작·판정·연출(회전, PERFECT/GOOD/MISS, FLOW, 체크포인트, NPC, 배경음악)은 **변경 없이 그대로 포팅**

### 제외 (이번 범위 아님)

- 동시에 여러 그룹이 각자 다른 방에서 동시 플레이 — 키오스크가 매장에 한 대뿐이므로 불필요. 한 번에 한 게임만 진행된다는 전제로 설계한다.
- 매장 간 기록 통합(원본의 `central.py`, 여러 매장 기록을 한 곳으로 모으는 기능) — 이 사이트가 유일한 "매장"이므로 전체 제거.
- exe 패키징 관련 코드(`build_exe.bat`, `.spec`, `dist/`, `sys.frozen` 분기) — 웹이므로 불필요.

## 아키텍처

### 페이지

| 경로 | 역할 | 로그인 |
|---|---|---|
| `/games/speed-climbing` | 키오스크 큰 화면 (로비·레이스·결과·랭킹) | 불필요 |
| `/games/speed-climbing/pad` | 휴대폰 컨트롤러 (버튼 하나, `?room=<코드>&p=<1\|2>` 쿼리로 접속) | 필요 (`next` 파라미터로 로그인 후 원래 URL 복귀) |

큰 화면(`index.html`+`game.js`+`bgm.js`)과 폰 화면(`pad.html`)의 HTML/CSS/게임 로직·연출은 원본을 최대한 그대로 가져온다. 에셋(`public/art/`, `public/fonts/`)은 이 사이트의 `public/games/speed-climbing/` 아래로 네임스페이스를 분리해 복사해, 기존 사이트 에셋과 충돌하지 않게 한다.

### 입장·좌석 배정 (원본 `Hub` → Supabase Realtime)

원본은 Python `Hub` 클래스가 메모리에 좌석(`owner`, `seen`, `tickets`)을 들고 있다가 WebSocket으로 중계했다. 서버가 없는 구조이므로 이 역할을 **Supabase Realtime**(DB 불필요, 클라이언트끼리 직접 pub/sub)으로 대체한다.

1. 키오스크가 로비 화면을 띄울 때마다(최초 진입 또는 라운드 종료 후 로비 복귀 시) 새 **방 코드**를 하나 생성하고, Realtime 채널 `speed-climbing:<코드>`를 구독한다. 이 코드를 QR과 화면에 표시한다.
2. 휴대폰이 QR을 찍으면 `/games/speed-climbing/pad?room=<코드>&p=<선호자리>`로 진입. 로그인이 안 돼 있으면 `/login?next=<인코딩된 원래 URL>`로 리다이렉트 후 로그인하면 원래 URL로 복귀.
3. 로그인된 폰이 같은 채널에 입장해 **Presence**로 자신의 `profile_id`(+선호 자리)를 알린다.
4. **키오스크가 유일한 좌석 배정 권한자**다 — Presence 변화를 구독해 1P/2P 중 비어 있는 자리를 먼저 들어온 순서로 배정하고, 그 결과를 채널에 broadcast(`{t:"seat", p:1, profileId, name}`)해서 모든 폰이 자기 자리를 안다. 이미 들어온 적 있는 `profile_id`가 재접속하면(새로고침·화면 꺼짐) 같은 자리를 그대로 돌려준다 — 원본의 `SEAT_GRACE`(15초)와 동일한 의도를 메모리 상태로 재현.
5. 두 자리가 이미 다른 `profile_id`로 채워진 상태에서 세 번째 사람이 들어오면 "자리가 다 찼어요" 안내만 보여주고 컨트롤러로 등록하지 않는다 (원본과 동일 문구/동작).
6. 로그인한 회원이므로 **닉네임을 직접 입력하지 않고** `profiles.name`을 그대로 표시용 이름으로 쓴다 (원본의 `nick.js` 닉네임 입력 로직은 제거).

### 조작 입력 중계

- 폰 → 버튼을 누르고 뗄 때마다 `channel.send({type:"broadcast", event:"input", payload:{p, down}})`
- 키오스크 → 같은 채널을 구독해 해당 슬롯의 캐릭터를 조작. `game.js` 내부의 회전·판정 로직 자체는 변경하지 않고, 입력이 들어오는 경로만 원본의 raw WebSocket(`new WebSocket(...'/ws?role=host')`)에서 Supabase Realtime 구독으로 교체한다.
- 시작(`/pad`에서 "시작" 누르면 아무 폰이나 가능), 라운드 종료 등 제어 메시지도 같은 채널의 broadcast로 통일.

### 기록 저장 (원본 `records.py`/`central.py` → Supabase)

- 로컬 파일(CSV/JSONL) 저장과 매장 간 통합 전송(`central.py`) 로직은 전부 제거.
- 새 Supabase 테이블 **`speed_climbing_plays`**: `id`, `profile_id`(→ `profiles.id`), `is_completed`, `time_sec`, `height_m`, `split5_sec`, `split10_sec`, `perfect_count`, `good_count`, `miss_count`, `falls_count`, `max_combo`, `flow_count`, `false_start`, `played_at`(기본값 `now()`).
- 레이스가 끝나면 **키오스크(비로그인 상태)가** 각 플레이어의 결과를 모아 Next.js API Route(`POST /api/speed-climbing/records`)로 보내고, 그 라우트가 `admin.ts`(service role) 클라이언트로 insert한다 — `/api/attendance`와 동일한 "비로그인 키오스크 + admin client" 패턴.
- 랭킹 조회(`GET /api/speed-climbing/records` 또는 서버 컴포넌트에서 직접 조회)는 오늘 TOP10 / 역대 TOP10을 원본과 동일한 기준(완등자는 빠른 기록 순 위, 미완등자는 높이 순 아래)으로 보여준다. NPC 기록은애초에 DB에 저장하지 않는다 (원본처럼 랭킹 제외).

### 변경 없이 그대로 포팅하는 부분

- `public/game.js`의 레이스 로직 전체: 벽 생성(`buildRoute`), 회전 속도(`omega`), 판정(`release`), FLOW, 체크포인트, NPC 난이도, 설정값(`TMAX`, `R`, `WALL` 등)
- `public/bgm.js` 배경음악·효과음 (파일 없이 WebAudio로 직접 연주, 서버 의존 없음)
- PC 키보드 테스트 모드(1P 스페이스바, 2P Enter) — 폰 없이 개발 중 디버그용으로 유지

## 데이터 흐름 요약

```
[키오스크 /games/speed-climbing]
   1. 방 코드 생성 → QR 표시 → Supabase Realtime 채널 구독(host)
[폰 A, 폰 B 각각 /games/speed-climbing/pad?room=...]
   2. QR 스캔 → (비로그인 시 로그인 후 복귀) → 같은 채널 Presence 입장
[키오스크]
   3. Presence 보고 1P/2P 배정 → 채널에 broadcast로 알림
[폰 A/B]
   4. 버튼 입력 → 채널 broadcast
[키오스크]
   5. 입력 받아 게임 진행 → 레이스 종료
   6. 결과를 POST /api/speed-climbing/records 로 전송
[API Route]
   7. admin client로 speed_climbing_plays 에 각 플레이어 profile_id와 함께 insert
[키오스크]
   8. 갱신된 랭킹 조회해 로비 화면에 표시, 새 방 코드 생성 후 1번으로
```
