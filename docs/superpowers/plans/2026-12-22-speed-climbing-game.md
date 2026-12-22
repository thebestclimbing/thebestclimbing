# 스피드 클라이밍 게임 웹 이식 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `/Users/han/Downloads/스피드 클라이밍 2` 폴더의 로컬 파이썬+정적 HTML 게임(**스피드·마라톤·루트 파인딩 3개 모드**, PC 키보드 조작은 완전히 제거되고 폰으로만 조작하는 최신 버전)을 `/games/speed-climbing`(키오스크 큰 화면) + `/games/speed-climbing/pad`(휴대폰 컨트롤러) 두 페이지로 이식한다. 게임 로직(`game.js`)·연출(`bgm.js`)은 그대로 재사용하고, 서버 역할(WebSocket 중계, 기록 저장)만 Supabase Realtime + Supabase 테이블로 교체한다.

**Architecture:** 원본의 Python `Hub`(WebSocket 중계 서버)를 **Supabase Realtime Broadcast + Presence**로 대체한다. 키오스크(`KioskClient.tsx`)와 폰(`PadClient.tsx`)은 각각 `window.SC_HOST` / `window.SC_PAD`라는 브릿지 객체를 전역에 설치하고, 원본 `game.js`는 **딱 두 군데(WebSocket 연결부, QR URL 생성부) + 모드별 API 경로 3줄 + profileId 주입 1줄만** 패치해서 이 브릿지를 쓰도록 한다. 그 외 `game.js`의 880여 줄 게임 로직(3개 모드의 물리·판정·그리기·사운드)은 **한 글자도 바꾸지 않고 그대로** 포팅한다. 기록 저장은 원본의 로컬 CSV/JSONL(모드별 폴더, `records.py`) 대신 Supabase 테이블 하나(`game_mode` 컬럼으로 구분) + 로그인 회원 `profile_id` 연계로 교체한다. 기록 조회/저장(`fetch('/api/...')`)은 원래도 일반 HTTP였기 때문에 브릿지를 거치지 않고 **그대로 우리 Next.js API 라우트를 호출**하게만 경로를 바꾼다 — WebSocket(실시간 중계)만 브릿지가 필요하다.

**Tech Stack:** Next.js App Router (Server Component 페이지 + Client Component 브릿지), `@supabase/supabase-js` Realtime(Broadcast/Presence), Supabase Postgres, `next/script`. 이 프로젝트에는 자동화 테스트 러너가 없으므로 검증은 `npm run lint`/`npm run build` + 두 개의 브라우저 창(키오스크 탭 + 폰 역할 탭 2개)으로 수동 확인한다.

**참고 스펙:** `docs/superpowers/specs/2026-12-22-speed-climbing-game-design.md`

**원본 게임 파일 위치:** `/Users/han/Downloads/스피드 클라이밍 2` — 이 플랜의 모든 "원본"은 이 폴더 기준이다.

---

## 브릿지 계약 (전체 작업의 기준이 되는 설계)

### `window.SC_HOST` (키오스크 쪽, `KioskClient.tsx`가 설치)

```ts
interface ScHost {
  readonly roomCode: string;
  readonly padUrl: string; // QR에 넣을 폰 접속 URL
  onPadChange(cb: (slot: 1 | 2, info: { profileId: string; name: string } | null) => void): void;
  onInput(cb: (slot: 1 | 2, down: boolean) => void): void;
  onStart(cb: () => void): void;
  sendMode(slot: 1 | 2, mode: Record<string, unknown>): void;
  sendFx(slot: 1 | 2, k: string): void;
  sendStat(slot: 1 | 2, stat: Record<string, unknown>): void;
  endRound(resultsBySlot: Record<string, unknown>): Promise<void>;
  padProfile(slot: 1 | 2): string | null; // 저장 시 profileId를 넣기 위한 조회용
}
```

**참고:** 원본도 기록 조회/저장(`fetch('/api/records...')`)은 WebSocket이 아니라 **일반 HTTP**였다. 그래서 이 부분은 브릿지로 감쌀 필요가 없다 — `game.js`의 `fetch` 호출이 가리키는 URL 문자열만 우리 Next.js API 라우트로 바꾸면 그대로 동작한다 (Task 4 Step 4 참고). `window.SC_HOST`가 다루는 건 WebSocket으로 하던 것(좌석 배정·입력 중계)과, 기록 저장 시 각 자리의 `profileId`를 알아내는 것(`padProfile`)뿐이다.

### `window.SC_PAD` (폰 쪽, `PadClient.tsx`가 설치)

```ts
interface ScPad {
  readonly slot: 0 | 1 | 2 | null; // 0 = 자리 없음(꽉 참)
  sendDown(): void;
  sendUp(): void;
  sendStart(): void;
}
```

**참고:** `PadClient.tsx`는 `mode`/`fx`/`st`/`signed_out` broadcast를 자기 `useEffect` 안에서 직접 받아 React state로 반영하므로(아래 Task 7), `window.SC_PAD`는 폰 → 키오스크 방향 전송(`sendDown`/`sendUp`/`sendStart`)과 현재 `slot` 조회만 제공하면 충분하다. 반대로 `window.SC_HOST`는 `game.js`(React 밖의 순수 vanilla 스크립트)가 직접 호출해야 하므로 콜백 등록 방식(`onPadChange`/`onInput`/`onStart`)이 필요하다 — 두 브릿지의 모양이 다른 이유다.

### Realtime 프로토콜

- 채널 이름: `speed-climbing:<방코드>` (방코드는 키오스크가 매 라운드 새로 발급하는 6자리 랜덤 문자열)
- Presence: 폰이 `channel.track({ name, preferredSlot })`를 호출할 때, 채널을 **`profile_id`를 presence key로** 생성해(`supabase.channel(name, { config: { presence: { key: profileId } } })`) 재접속(새로고침 등) 시 같은 키로 자동 재매칭되게 한다. 원본의 15초 재접속 유예(`SEAT_GRACE`)는 Presence 자체의 하트비트 타임아웃으로 대체되므로 별도 타이머가 필요 없다.
- Broadcast: 이벤트 이름은 전부 `"msg"` 하나로 통일하고, payload의 `t` 필드로 종류를 구분한다 (`seat`, `input`, `start`, `mode`, `fx`, `st`, `signed_out`). 특정 자리에게만 보내는 메시지는 `to: 1|2` 필드로 표시하고, 수신 측이 자기 자리와 다르면 무시한다.
- 좌석 배정: 키오스크가 Presence `join` 이벤트를 받으면, 이미 그 `profile_id`가 배정된 자리가 있으면 그대로 재확인(`seat` broadcast)하고, 없으면 `preferredSlot` 우선순으로 빈 자리를 찾아 배정한다. 둘 다 차 있으면 `slot: 0`으로 broadcast해서 폰에 "자리가 다 찼어요"를 띄운다.

---

### Task 1: DB 마이그레이션 — `speed_climbing_plays` 테이블

**Files:**
- Create: `supabase/migrations/042_speed_climbing_plays.sql`

- [ ] **Step 1: 마이그레이션 파일 작성**

```sql
CREATE TABLE speed_climbing_plays (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  profile_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  game_mode TEXT NOT NULL CHECK (game_mode IN ('speed', 'marathon', 'route')),
  mode SMALLINT NOT NULL CHECK (mode IN (1, 2)), -- 혼자(1)/둘이(2), game_mode와는 다른 축
  round_result TEXT NOT NULL CHECK (round_result IN ('done', 'quit')),
  is_completed BOOLEAN NOT NULL DEFAULT FALSE, -- 마라톤에서는 쓰지 않음(항상 FALSE)
  time_sec NUMERIC, -- 스피드/루트 파인딩: 완등 기록(초) · 마라톤: 버틴 시간(초)
  height_m NUMERIC NOT NULL DEFAULT 0,
  split5_sec NUMERIC, -- 스피드만
  split10_sec NUMERIC, -- 스피드만
  perfect_count INTEGER NOT NULL DEFAULT 0,
  good_count INTEGER NOT NULL DEFAULT 0,
  miss_count INTEGER NOT NULL DEFAULT 0, -- 마라톤은 쓰지 않음
  falls_count INTEGER NOT NULL DEFAULT 0, -- 마라톤은 쓰지 않음
  max_combo INTEGER NOT NULL DEFAULT 0,
  flow_count INTEGER NOT NULL DEFAULT 0,
  false_start BOOLEAN NOT NULL DEFAULT FALSE, -- 마라톤은 쓰지 않음
  grabs_count INTEGER, -- 마라톤·루트 파인딩: 잡은 홀드 수
  best_hops INTEGER, -- 루트 파인딩: 가장 빠른 길의 홀드 수
  played_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE speed_climbing_plays ENABLE ROW LEVEL SECURITY;

-- 랭킹판은 키오스크(비로그인)에서도 보여야 하므로 전체 공개 조회 허용.
-- 쓰기는 /api/speed-climbing/records 가 admin client로만 수행 (별도 insert 정책 없음 = 일반 클라이언트는 쓰기 불가).
CREATE POLICY "speed_climbing_plays_select_all"
  ON speed_climbing_plays FOR SELECT
  USING (true);
```

- [ ] **Step 2: Supabase에 적용**

Run: `supabase db push` (또는 Supabase SQL Editor에서 직접 실행)
Expected: `speed_climbing_plays` 테이블 생성, RLS 활성화, select 정책 1개 등록

- [ ] **Step 3: 커밋**

```bash
git add supabase/migrations/042_speed_climbing_plays.sql
git commit -m "feat: speed_climbing_plays 테이블 추가"
```

---

### Task 2: AppShell에서 게임 페이지를 전체화면으로 제외

**Files:**
- Modify: `src/components/AppShell.tsx`

게임 화면(1920×1080 캔버스를 화면에 꽉 채워 스케일링하는 구조)은 사이트 공통 헤더·하단 탭바·`max-w-4xl` 패딩이 있으면 안 된다. 현재 `/shop` 경로만 이 "전체화면" 예외를 받고 있으므로 같은 방식으로 `/games/speed-climbing`도 추가한다.

- [ ] **Step 1: `isShopPage` 옆에 게임 페이지 판정 추가**

`src/components/AppShell.tsx`에서 (현재 11번째 줄 전후):

```tsx
  const isShopPage = pathname.startsWith("/shop");
```

→

```tsx
  const isShopPage = pathname.startsWith("/shop");
  const isGamePage = pathname.startsWith("/games/speed-climbing");
```

- [ ] **Step 2: `hideTabBar`에 포함**

```tsx
  const hideTabBar =
    isShopPage ||
    pathname.startsWith("/admin") ||
```

→

```tsx
  const hideTabBar =
    isShopPage ||
    isGamePage ||
    pathname.startsWith("/admin") ||
```

- [ ] **Step 3: 데스크톱 헤더 조건에 포함**

```tsx
      {pathname !== "/attendance" && !isShopPage && (
      <header className="sticky top-0 z-50 hidden border-b border-[var(--border)] bg-[var(--surface)]/95 backdrop-blur md:block">
```

→

```tsx
      {pathname !== "/attendance" && !isShopPage && !isGamePage && (
      <header className="sticky top-0 z-50 hidden border-b border-[var(--border)] bg-[var(--surface)]/95 backdrop-blur md:block">
```

- [ ] **Step 4: 모바일 헤더 조건에 포함**

```tsx
      {!isShopPage && <header className="sticky top-0 z-50 flex items-center justify-between border-b border-[var(--border)] bg-[var(--surface)] px-4 py-3 pt-[var(--safe-area-top)] md:hidden">
```

→

```tsx
      {!isShopPage && !isGamePage && <header className="sticky top-0 z-50 flex items-center justify-between border-b border-[var(--border)] bg-[var(--surface)] px-4 py-3 pt-[var(--safe-area-top)] md:hidden">
```

- [ ] **Step 5: 모바일 메뉴 드로어 조건에 포함**

```tsx
      {!isShopPage && <AnimatePresence>
        {menuOpen && (
```

→

```tsx
      {!isShopPage && !isGamePage && <AnimatePresence>
        {menuOpen && (
```

- [ ] **Step 6: main 래퍼 조건에 포함**

```tsx
      {isShopPage ? children : (
        <main className="mx-auto max-w-4xl px-4 pb-8 md:pb-0 lg:max-w-5xl lg:px-6 lg:pb-10 xl:max-w-6xl xl:px-8 xl:pb-12">
          {children}
        </main>
      )}
```

→

```tsx
      {isShopPage || isGamePage ? children : (
        <main className="mx-auto max-w-4xl px-4 pb-8 md:pb-0 lg:max-w-5xl lg:px-6 lg:pb-10 xl:max-w-6xl xl:px-8 xl:pb-12">
          {children}
        </main>
      )}
```

- [ ] **Step 7: 린트 확인**

Run: `npm run lint`
Expected: 에러 없음

---

### Task 3: 정적 에셋 복사

**Files:**
- Create: `public/games/speed-climbing/art/*` (원본 `public/art/*` 전체 복사)
- Create: `public/games/speed-climbing/fonts/*` (원본 `public/fonts/*` 전체 복사)
- Create: `public/games/speed-climbing/vendor/qrcode.js` (원본 그대로)
- Create: `public/games/speed-climbing/bgm.js` (원본 그대로, 수정 없음)

- [ ] **Step 1: 복사 실행**

```bash
mkdir -p "public/games/speed-climbing"
cp -r "/Users/han/Downloads/스피드 클라이밍 2/public/art" "public/games/speed-climbing/art"
cp -r "/Users/han/Downloads/스피드 클라이밍 2/public/fonts" "public/games/speed-climbing/fonts"
mkdir -p "public/games/speed-climbing/vendor"
cp "/Users/han/Downloads/스피드 클라이밍 2/public/vendor/qrcode.js" "public/games/speed-climbing/vendor/qrcode.js"
cp "/Users/han/Downloads/스피드 클라이밍 2/public/bgm.js" "public/games/speed-climbing/bgm.js"
```

- [ ] **Step 2: 복사 결과 확인**

Run: `ls public/games/speed-climbing && ls public/games/speed-climbing/art | wc -l`
Expected: `art`, `fonts`, `vendor`, `bgm.js`가 보이고 art 폴더 안에 원본과 동일한 개수(약 36개)의 이미지 파일

- [ ] **Step 3: 커밋**

```bash
git add public/games/speed-climbing
git commit -m "feat: 스피드 클라이밍 게임 에셋(아트·폰트·QR라이브러리·BGM) 추가"
```

---

### Task 4: `game.js` 포팅 — 그대로 복사 + 2곳만 패치

**Files:**
- Create: `public/games/speed-climbing/game.js` (원본 복사 후 아래 2곳만 수정)

- [ ] **Step 1: 원본 그대로 복사**

```bash
cp "/Users/han/Downloads/스피드 클라이밍 2/public/game.js" "public/games/speed-climbing/game.js"
```

- [ ] **Step 2: 접속부 패치**

`public/games/speed-climbing/game.js`에서 다음 블록을 찾는다 (`/* ================= 접속 ================= */` 바로 아래, `function setupQR()` 바로 위까지):

```js
/* ================= 접속 ================= */
let ws=null;const pads={1:false,2:false},names={1:'',2:''};
function send(o){if(ws&&ws.readyState===1)ws.send(JSON.stringify(o))}
function connect(){
 try{ws=new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host+'/ws?role=host')}catch(e){return}
 ws.onopen=()=>pushModes();
 ws.onclose=()=>setTimeout(connect,1500);
 ws.onmessage=e=>{let m;try{m=JSON.parse(e.data)}catch(_){return}onMsg(m)};
}
function onMsg(m){
 const p=m.p;
 if(m.t==='replaced'){document.body.innerHTML='<p style="color:#fff;font:30px POP;padding:40px">다른 창에서 열렸어요</p>';return}
 if(m.t==='pad'){pads[p]=m.on;if(m.name)names[p]=m.name;if(!m.on&&state==='lobby')names[p]='';updLobby();if(m.on)pushModes();return}
 if(m.t==='name'){names[p]=m.name||'';updLobby();return}
 if(m.t==='ping'){send({t:'pong',c:m.c,to:p});return}
 if(m.t==='start'){if(state==='lobby')startGame();return}
 if(m.t==='down')press(p,true,'pad');
 else if(m.t==='up')press(p,false,'pad');
}
function pushModes(){for(const p of [1,2])if(pads[p])send({to:p,...padMode(p)})}
```

이 블록 전체를 아래로 **교체**한다 (이 밑의 `function padMode(p){...}` 함수는 그대로 둔다 — 건드리지 않음):

```js
/* ================= 접속 (Supabase Realtime 브릿지로 교체) ================= */
const pads={1:false,2:false},names={1:'',2:''};
function send(o){
 const H=window.SC_HOST;if(!H)return;
 if(o.t==='fx')H.sendFx(o.to,o.k);
 else if(o.t==='mode')H.sendMode(o.to,o);
 else if(o.t==='st')H.sendStat(o.to,o);
 else if(o.t==='round_end')H.endRound(o.results);
}
function connect(){
 const H=window.SC_HOST;
 H.onPadChange((p,info)=>{pads[p]=!!info;names[p]=info?(info.name||''):'';if(!info&&state==='lobby')names[p]='';updLobby();if(info)pushModes()});
 H.onInput((p,down)=>press(p,down,'pad'));
 H.onStart(()=>{if(state==='lobby')startGame()});
 pushModes();
}
function pushModes(){for(const p of [1,2])if(pads[p])send({to:p,...padMode(p)})}
```

**설명:** `toLobby()`와 `showResult()`가 호출하는 `send({t:'round_end',results})`도 이제 위에서 재정의한 `send()` 안에서 `H.endRound(...)`로 자동 라우팅되므로, 이 두 함수는 **건드릴 필요가 없다**. `grab()`/`missFall()`/`finish()`/`press()`의 `send({to:pl.p,t:'fx'|'mode',...})` 호출들, 250ms 주기 `st` 전송도 전부 같은 이유로 **원본 그대로 둔다**.

- [ ] **Step 3: QR URL 생성부 패치**

```js
async function setupQR(){
 if(location.protocol==='file:'){$('qr').innerHTML='<b>start.bat</b>로 실행해야<br>QR이 나와요';return}
 let ip=location.hostname,port=8448;
 try{const j=await (await fetch('/info')).json();ip=j.ip;port=j.https}catch(e){}
 const url=`https://${ip}:${port}/pad`;$('url').textContent=url;
 if(window.qrcode){const q=qrcode(0,'M');q.addData(url);q.make();$('qr').innerHTML=q.createSvgTag({cellSize:8,margin:16,scalable:true})}
 else $('qr').textContent='QR을 불러오지 못했어요. 아래 주소를 휴대폰에 입력해 주세요';
}
```

→

```js
async function setupQR(){
 const url=window.SC_HOST.padUrl;
 $('url').textContent=url;
 if(window.qrcode){const q=qrcode(0,'M');q.addData(url);q.make();$('qr').innerHTML=q.createSvgTag({cellSize:8,margin:16,scalable:true})}
 else $('qr').textContent='QR을 불러오지 못했어요. 아래 주소를 휴대폰에 입력해 주세요';
}
```

- [ ] **Step 4: 모드별 기록 API 경로 패치**

원본의 기록 조회/저장(`mkRec(url)`)은 WebSocket이 아니라 **일반 `fetch`**라서 브릿지가 필요 없다 — 모드마다 다른 URL로 요청을 보내는 `MODES` 객체의 `api` 문자열 3개만 우리 쪽 라우트로 바꾸면 된다. 파일 위쪽(30~33번째 줄 근처)에서:

```js
const MODES={
 speed:{name:'스피드',sub:'15m 루트를 누가 더 빨리?',api:'/api/records'},
 marathon:{name:'마라톤',sub:'한 번 실수하면 끝! 높이+시간 점수',api:'/api/records_marathon'},
 route:{name:'루트 파인딩',sub:'갈래길 홀드에서 가장 빠른 길 찾기',api:'/api/records_route'}
};
```

→

```js
const MODES={
 speed:{name:'스피드',sub:'15m 루트를 누가 더 빨리?',api:'/api/speed-climbing/records?mode=speed'},
 marathon:{name:'마라톤',sub:'한 번 실수하면 끝! 높이+시간 점수',api:'/api/speed-climbing/records?mode=marathon'},
 route:{name:'루트 파인딩',sub:'갈래길 홀드에서 가장 빠른 길 찾기',api:'/api/speed-climbing/records?mode=route'}
};
```

`mkRec(url)`/`RECS`/`REC` 함수 본체는 **한 글자도 건드리지 않는다** — 여전히 똑같이 `fetch(url, ...)`를 할 뿐이고, 그 URL이 이제 우리 Next.js API를 가리킬 뿐이다.

- [ ] **Step 5: 플레이어에 `profileId` 싣기**

`saveRecord()` 함수 안의 `R_.save({mode:G.n,result,dur:...,players:ps.map(pl=>({p:pl.p,npc:pl.npc,name:pl.name,score:scoreOf(pl),...}))` 부분을 찾는다:

```js
 return R_.save({mode:G.n,result,dur:mara?gameT():Math.min(TMAX,gameT()),players:ps.map(pl=>({p:pl.p,npc:pl.npc,name:pl.name,score:scoreOf(pl),
```

→

```js
 return R_.save({mode:G.n,result,dur:mara?gameT():Math.min(TMAX,gameT()),players:ps.map(pl=>({p:pl.p,npc:pl.npc,name:pl.name,profileId:(window.SC_HOST.padProfile&&window.SC_HOST.padProfile(pl.p))||null,score:scoreOf(pl),
```

`window.SC_HOST`의 `padProfile(slot)` 메서드는 Task 6에서 `KioskClient.tsx`에 같이 구현한다.

- [ ] **Step 6: diff 확인**

Run: `diff "/Users/han/Downloads/스피드 클라이밍 2/public/game.js" public/games/speed-climbing/game.js`
Expected: 위 4곳(접속부 블록, QR부, `MODES.api` 3줄, profileId 1줄)만 다르게 나와야 한다. 다른 줄이 바뀌어 있다면 실수로 수정된 것이니 원복한다.

- [ ] **Step 7: 커밋**

```bash
git add public/games/speed-climbing/game.js
git commit -m "feat: game.js 포팅 (WebSocket -> Supabase Realtime 브릿지로 교체)"
```

---

### Task 5: 레코드 API 라우트

**Files:**
- Create: `src/app/api/speed-climbing/records/route.ts`

원본 `records.py`의 `_scores()`/`_summary()`/`ingest()` 로직을 TypeScript로 옮긴다. `?mode=speed|marathon|route` 쿼리로 3개 모드를 구분하고(원본의 `/api/records`·`/api/records_marathon`·`/api/records_route` 3개 경로에 대응), 모드마다 통계 모양과 점수 계산식이 다르다. `round_result='quit'`인 판은 랭킹 계산에서 제외한다 (원본과 동일).

- [ ] **Step 1: 라우트 작성**

```ts
import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

type GameMode = "speed" | "marathon" | "route";

type PlayerStats = {
  fin?: number;
  time: number;
  height: number;
  split5?: number;
  split10?: number;
  perfect: number;
  good: number;
  miss?: number;
  falls?: number;
  combo: number;
  flow: number;
  fstart?: number;
  grabs?: number;
  best?: number;
};

type PlayerPayload = {
  p: number;
  npc: boolean;
  profileId: string | null;
  name: string;
  score: number;
  stats: PlayerStats;
};

type SavePayload = {
  mode: number;
  result: "done" | "quit";
  players: PlayerPayload[];
};

type RankRow = {
  id: string;
  profileId: string;
  name: string | null;
  fin: boolean;
  time: number | null;
  height: number;
  score: number;
  date: string;
  playedAt: string;
};

function todayKST(): string {
  return new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Seoul" });
}

/** game.js의 scoreOf()와 동일한 식 — 마라톤은 높이×100+시간×10, 나머지는 완등 시간/높이 기준 */
function scoreOf(gameMode: GameMode, fin: boolean, timeSec: number | null, heightM: number): number {
  if (gameMode === "marathon") return Math.round(heightM * 100 + (timeSec ?? 0) * 10);
  return fin ? 100000 - Math.round((timeSec ?? 0) * 100) : Math.round(heightM * 100);
}

function parseMode(request: Request): GameMode {
  const mode = new URL(request.url).searchParams.get("mode");
  return mode === "marathon" || mode === "route" ? mode : "speed";
}

async function buildSummary(supabase: ReturnType<typeof createAdminClient>, gameMode: GameMode) {
  const { data, error } = await supabase
    .from("speed_climbing_plays")
    .select("id, profile_id, is_completed, time_sec, height_m, played_at, profile:profiles(name)")
    .eq("game_mode", gameMode)
    .eq("round_result", "done");

  if (error) throw error;

  type Row = {
    id: string;
    profile_id: string;
    is_completed: boolean;
    time_sec: number | null;
    height_m: number;
    played_at: string;
    profile: { name: string | null } | { name: string | null }[] | null;
  };

  const rows: RankRow[] = ((data ?? []) as Row[]).map((r) => {
    const profile = Array.isArray(r.profile) ? r.profile[0] : r.profile;
    return {
      id: r.id,
      profileId: r.profile_id,
      name: profile?.name ?? null,
      fin: r.is_completed,
      time: r.time_sec,
      height: r.height_m,
      score: scoreOf(gameMode, r.is_completed, r.time_sec, r.height_m),
      date: new Date(r.played_at).toLocaleDateString("en-CA", { timeZone: "Asia/Seoul" }),
      playedAt: r.played_at,
    };
  });

  const today = todayKST();
  const sorted = rows.slice().sort((a, b) => b.score - a.score || a.playedAt.localeCompare(b.playedAt));
  const todayRows = sorted.filter((r) => r.date === today);

  return {
    unit: "점",
    top: sorted.slice(0, 10),
    todayTop: todayRows.slice(0, 10),
    count: sorted.length,
    todayCount: todayRows.length,
    best: sorted[0] ?? null,
    todayBest: todayRows[0] ?? null,
    plays: rows.length,
    todayPlays: todayRows.length,
    sorted,
  };
}

export async function GET(request: Request) {
  const gameMode = parseMode(request);
  const supabase = createAdminClient();
  try {
    const summary = await buildSummary(supabase, gameMode);
    const { sorted: _sorted, ...publicSummary } = summary;
    return NextResponse.json(publicSummary);
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const gameMode = parseMode(request);
  let body: SavePayload;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "잘못된 요청입니다." }, { status: 400 });
  }

  const supabase = createAdminClient();
  const players = body.players ?? [];
  const isMarathon = gameMode === "marathon";

  const rows = players
    .filter((p) => !p.npc && p.profileId)
    .map((p) => {
      const s = p.stats;
      return {
        profile_id: p.profileId,
        game_mode: gameMode,
        mode: body.mode === 2 ? 2 : 1,
        round_result: body.result === "quit" ? "quit" : "done",
        is_completed: isMarathon ? false : !!s.fin,
        time_sec: isMarathon ? s.time : s.fin ? s.time : null,
        height_m: s.height,
        split5_sec: isMarathon ? null : s.split5 || null,
        split10_sec: isMarathon ? null : s.split10 || null,
        perfect_count: s.perfect,
        good_count: s.good,
        miss_count: isMarathon ? 0 : s.miss ?? 0,
        falls_count: isMarathon ? 0 : s.falls ?? 0,
        max_combo: s.combo,
        flow_count: s.flow,
        false_start: isMarathon ? false : !!s.fstart,
        grabs_count: s.grabs ?? null,
        best_hops: s.best ?? null,
      };
    });

  if (rows.length > 0) {
    const { error: insertError } = await supabase.from("speed_climbing_plays").insert(rows);
    if (insertError) {
      return NextResponse.json({ error: insertError.message }, { status: 500 });
    }
  }

  try {
    const summary = await buildSummary(supabase, gameMode);
    const today = todayKST();
    // 원본과 동일하게 클라이언트가 보낸 players와 같은 길이·순서로 mine을 돌려준다
    // (NPC·비로그인 자리는 null — 클라이언트의 saveRecord()가 ps[i]와 그대로 짝지어 쓴다. G.pl 순서 보존이 핵심)
    const mine = players.map((p) => {
      if (p.npc || !p.profileId || body.result === "quit") return null;
      const s = p.stats;
      const sc = scoreOf(gameMode, !isMarathon && !!s.fin, s.time ?? null, s.height);
      const rank = 1 + summary.sorted.filter((r) => r.score > sc).length;
      const todayOthers = summary.sorted.filter((r) => r.date === today);
      const todayRank = 1 + todayOthers.filter((r) => r.score > sc).length;
      // 참고: 원본은 "삽입 전" 스냅샷과 비교해 isNew를 계산한다. 여기서는 삽입 후 전체와 비교하는
      // 근사치를 쓴다 — 방금 넣은 자기 기록과 정확히 같은 점수의 동점자가 이미 있으면
      // 드물게 "새 기록"으로 잘못 표시될 수 있는 정도의 사소한 차이다.
      const isNew = sc > 0 && summary.sorted.every((r) => r.score <= sc);
      return { p: p.p, rank, todayRank, todayOf: todayOthers.length, of: summary.sorted.length, isNew };
    });
    const { sorted: _sorted, ...publicSummary } = summary;
    return NextResponse.json({ ...publicSummary, mine, id: rows[0]?.profile_id ?? null });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
```

- [ ] **Step 2: 타입 체크**

Run: `npx tsc --noEmit`
Expected: `src/app/api/speed-climbing/records/route.ts` 관련 에러 없음

- [ ] **Step 3: 커밋**

```bash
git add src/app/api/speed-climbing/records/route.ts
git commit -m "feat: 스피드 클라이밍 기록 저장/랭킹 API 라우트 추가"
```

---

### Task 6: `KioskClient.tsx` — 큰 화면 브릿지 + 마크업

**Files:**
- Create: `src/app/games/speed-climbing/KioskClient.tsx`
- Create: `src/app/games/speed-climbing/bridge-types.ts`

- [ ] **Step 1: 브릿지 타입 선언**

```ts
// src/app/games/speed-climbing/bridge-types.ts
export interface ScHostPadInfo {
  profileId: string;
  name: string;
}

export interface ScHost {
  readonly roomCode: string;
  readonly padUrl: string;
  onPadChange(cb: (slot: 1 | 2, info: ScHostPadInfo | null) => void): void;
  onInput(cb: (slot: 1 | 2, down: boolean) => void): void;
  onStart(cb: () => void): void;
  sendMode(slot: 1 | 2, mode: Record<string, unknown>): void;
  sendFx(slot: 1 | 2, k: string): void;
  sendStat(slot: 1 | 2, stat: Record<string, unknown>): void;
  endRound(resultsBySlot: Record<string, unknown>): Promise<void>;
  padProfile(slot: 1 | 2): string | null;
}

export interface ScPad {
  readonly slot: 0 | 1 | 2 | null;
  sendDown(): void;
  sendUp(): void;
  sendStart(): void;
}

declare global {
  interface Window {
    SC_HOST: ScHost;
    SC_PAD: ScPad;
    qrcode: unknown;
  }
}
```

- [ ] **Step 2: `KioskClient.tsx` 작성**

```tsx
"use client";

import { useEffect, useRef, useState } from "react";
import Script from "next/script";
import { createClient } from "@/lib/supabase/client";
import type { RealtimeChannel } from "@supabase/supabase-js";
import type { ScHostPadInfo } from "./bridge-types";

function randomRoomCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "";
  for (let i = 0; i < 6; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
}

export default function KioskClient() {
  const [bridgeReady, setBridgeReady] = useState(false);
  const channelRef = useRef<RealtimeChannel | null>(null);

  useEffect(() => {
    const supabase = createClient();
    const seatOwner: Record<1 | 2, string | null> = { 1: null, 2: null };
    const seatInfo: Record<1 | 2, ScHostPadInfo | null> = { 1: null, 2: null };
    const padChangeCbs: ((slot: 1 | 2, info: ScHostPadInfo | null) => void)[] = [];
    const inputCbs: ((slot: 1 | 2, down: boolean) => void)[] = [];
    const startCbs: (() => void)[] = [];
    let roomCode = randomRoomCode();

    function slotOf(profileId: string): 1 | 2 | null {
      if (seatOwner[1] === profileId) return 1;
      if (seatOwner[2] === profileId) return 2;
      return null;
    }

    function sendTo(slot: 1 | 2, msg: Record<string, unknown>) {
      channelRef.current?.send({ type: "broadcast", event: "msg", payload: { ...msg, to: slot } });
    }

    function broadcastSeat(profileId: string, slot: 0 | 1 | 2) {
      channelRef.current?.send({
        type: "broadcast",
        event: "msg",
        payload: { t: "seat", profileId, slot },
      });
    }

    function assignSeat(profileId: string, info: ScHostPadInfo, preferredSlot?: number) {
      const existing = slotOf(profileId);
      if (existing) {
        broadcastSeat(profileId, existing);
        return;
      }
      const order: (1 | 2)[] = preferredSlot === 2 ? [2, 1] : [1, 2];
      for (const slot of order) {
        if (!seatOwner[slot]) {
          seatOwner[slot] = profileId;
          seatInfo[slot] = info;
          broadcastSeat(profileId, slot);
          for (const cb of padChangeCbs) cb(slot, info);
          return;
        }
      }
      broadcastSeat(profileId, 0);
    }

    function openChannel(code: string) {
      const channel = supabase.channel(`speed-climbing:${code}`);
      channel.on("broadcast", { event: "msg" }, ({ payload }: { payload: Record<string, unknown> }) => {
        if (payload.t === "input") {
          const slot = slotOf(payload.from as string);
          if (slot) for (const cb of inputCbs) cb(slot, payload.down as boolean);
        } else if (payload.t === "start") {
          for (const cb of startCbs) cb();
        }
      });
      channel.on(
        "presence",
        { event: "join" },
        ({ key, newPresences }: { key: string; newPresences: unknown[] }) => {
          const info = newPresences[newPresences.length - 1] as { name?: string; preferredSlot?: number };
          assignSeat(key, { profileId: key, name: info.name ?? "" }, info.preferredSlot);
        }
      );
      channel.on("presence", { event: "leave" }, ({ key }: { key: string }) => {
        const slot = slotOf(key);
        if (!slot) return;
        seatOwner[slot] = null;
        seatInfo[slot] = null;
        for (const cb of padChangeCbs) cb(slot, null);
      });
      channel.subscribe();
      channelRef.current = channel;
    }

    openChannel(roomCode);

    window.SC_HOST = {
      get roomCode() {
        return roomCode;
      },
      get padUrl() {
        return `${window.location.origin}/games/speed-climbing/pad?room=${roomCode}`;
      },
      onPadChange(cb) {
        padChangeCbs.push(cb);
      },
      onInput(cb) {
        inputCbs.push(cb);
      },
      onStart(cb) {
        startCbs.push(cb);
      },
      sendMode(slot, mode) {
        sendTo(slot, { t: "mode", ...mode });
      },
      sendFx(slot, k) {
        sendTo(slot, { t: "fx", k });
      },
      sendStat(slot, stat) {
        sendTo(slot, { t: "st", ...stat });
      },
      async endRound(resultsBySlot) {
        for (const slot of [1, 2] as const) {
          if (!seatOwner[slot]) continue;
          sendTo(slot, { t: "signed_out", result: (resultsBySlot as Record<string, unknown>)[slot] ?? null });
        }
        seatOwner[1] = null;
        seatOwner[2] = null;
        seatInfo[1] = null;
        seatInfo[2] = null;
        const oldChannel = channelRef.current;
        roomCode = randomRoomCode();
        openChannel(roomCode);
        if (oldChannel) await supabase.removeChannel(oldChannel);
      },
      padProfile(slot) {
        return seatInfo[slot]?.profileId ?? null;
      },
    };
    setBridgeReady(true);

    return () => {
      if (channelRef.current) supabase.removeChannel(channelRef.current);
    };
  }, []);

  return (
    <>
      <div id="stage" className="lobby">
        <canvas id="cv" width={1920} height={1080} />
        <div id="lobby">
          <div id="logo">
            <h1>
              스피드 <b>클라이밍</b>
            </h1>
            <br />
            <p id="logoSub">15m 벽, 누가 먼저 버저를 칠까?</p>
          </div>
          <div id="qrTicket" className="panel">
            <small>참가 QR</small>
            <h3>폰으로 찍으세요!</h3>
            <div id="qr">QR 준비 중</div>
            <p id="padCount">먼저 찍은 사람이 1P</p>
            <p id="url" />
          </div>
          <div id="howto" className="panel">
            <h3>휴대폰 버튼 하나로 오르기</h3>
            <ol>
              <li>
                <i id="hw1" />
                <b>꾹 누르면</b>
                <br />몸이 빙글 돌아요
              </li>
              <li>
                <i id="hw2" />
                손이 홀드에 닿을 때
                <br />
                <b>손을 떼면 탁!</b>
              </li>
              <li>
                <i id="hw3" />
                <span id="hw3t">
                  반복해서 꼭대기
                  <br />
                  <b>버저</b>를 치면 완등!
                </span>
              </li>
            </ol>
          </div>
          <div id="seats">
            <div className="seat" id="seat1" />
            <div className="seat" id="seat2" />
          </div>
          <div id="startHint" />
          <div id="modeSel" />
          <div id="recBoard" className="panel" />
          <button id="setBtn">⚙ 세부 설정 (S)</button>
        </div>
        <div id="result" className="hide" />
        <div id="settings" className="hide" />
        <div id="sound" className="hide">
          화면을 한 번 누르면 소리가 켜져요
        </div>
      </div>
      {bridgeReady && (
        <>
          <Script src="/games/speed-climbing/vendor/qrcode.js" strategy="afterInteractive" />
          <Script src="/games/speed-climbing/bgm.js" strategy="afterInteractive" />
          <Script src="/games/speed-climbing/game.js" strategy="afterInteractive" />
        </>
      )}
    </>
  );
}
```

**중요:** 이 JSX는 원본 `/Users/han/Downloads/스피드 클라이밍 2/public/index.html`의 `<body>` 안쪽(104~123번째 줄, `<div id="stage">`부터 `</div>` 전까지)을 그대로 옮긴 것이다. v1에 있던 `<div id="help">`(PC 키보드 안내)는 v2에서 제거됐으므로 포함하지 않는다. 위 코드와 원본을 나란히 비교해 구조가 1:1로 맞는지 반드시 확인한다 — 아이디(id)가 하나라도 다르면 `game.js`가 `$('그id')`로 못 찾아서 전체가 깨진다.

- [ ] **Step 3: 원본 CSS를 전역으로 포함**

`public/games/speed-climbing/index.css`를 새로 만들어 원본 `index.html`의 `<style>` 안 내용(9~96번째 줄)을 그대로 옮긴다:

```bash
mkdir -p public/games/speed-climbing
```

파일 `public/games/speed-climbing/index.css`에 원본 `<style>...</style>` 내용을 그대로 붙여넣는다 (CSS 문법은 바뀌지 않으므로 복사 그대로).

- [ ] **Step 4: 린트 확인**

Run: `npm run lint`
Expected: 에러 없음 (이 시점엔 `page.tsx`가 아직 없어 사용되지 않는 파일 경고만 가능 — Task 8에서 해소)

- [ ] **Step 5: 커밋**

```bash
git add src/app/games/speed-climbing/KioskClient.tsx src/app/games/speed-climbing/bridge-types.ts public/games/speed-climbing/index.css
git commit -m "feat: 스피드 클라이밍 키오스크 브릿지(KioskClient) 추가"
```

---

### Task 7: `PadClient.tsx` — 폰 컨트롤러 브릿지 + 마크업

**Files:**
- Create: `src/app/games/speed-climbing/pad/PadClient.tsx`
- Create: `public/games/speed-climbing/pad.css`

원본 `pad.html`(203줄)의 `<style>`과 `<body>` 마크업, 그리고 인라인 `<script>`(86~200번째 줄)의 로직을 포팅한다. 원본은 `nick.js`로 닉네임을 직접 입력받지만, 우리는 로그인한 회원이므로 **닉네임 입력 UI 자체를 제거**하고 `profiles.name`을 그대로 쓴다.

- [ ] **Step 1: CSS 포팅**

`public/games/speed-climbing/pad.css`에 원본 `pad.html`의 `<style>` 내용(9~49번째 줄)을 그대로 복사한다.

- [ ] **Step 2: `PadClient.tsx` 작성**

```tsx
"use client";

import { useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";

type ModeMsg = { mode: string; [key: string]: unknown };

export default function PadClient({
  profileId,
  name,
  roomCode,
  preferredSlot,
}: {
  profileId: string;
  name: string;
  roomCode: string;
  preferredSlot: 1 | 2 | null;
}) {
  const [slot, setSlot] = useState<0 | 1 | 2 | null>(null);
  const [connected, setConnected] = useState(false);
  const [enabled, setEnabled] = useState(false);
  const [screen, setScreen] = useState<
    "intro" | "lobby" | "ready" | "climb" | "done" | "spec" | "wait" | "result" | "out"
  >("intro");
  const [pending, setPending] = useState<ModeMsg | null>(null);
  const [gmName, setGmName] = useState("");
  const [countdown, setCountdown] = useState("준비");
  const [stats, setStats] = useState({ m: "0.0m", tm: "0.0", c: 0, flow: false });
  const [judge, setJudge] = useState<{ text: string; color: string } | null>(null);
  const [doneInfo, setDoneInfo] = useState<{ title: string; text: string } | null>(null);
  const [resultHtml, setResultHtml] = useState("");
  const slotRef = useRef<0 | 1 | 2 | null>(null);
  const gripDownRef = useRef(false);
  const enabledRef = useRef(false);

  useEffect(() => {
    const supabase = createClient();
    const channel = supabase.channel(`speed-climbing:${roomCode}`, {
      config: { presence: { key: profileId } },
    });

    function applyMode(m: ModeMsg) {
      setScreen(m.mode as typeof screen);
      if (m.mode === "lobby") {
        setGmName((m.gmName as string) ?? "");
      } else if (m.mode === "ready") {
        const go = (m.go as number) ?? 4;
        const end = performance.now() + go * 1000;
        const tick = () => {
          const r = (end - performance.now()) / 1000;
          setCountdown(r > 3 ? "준비" : r > 0 ? String(Math.ceil(r)) : "GO!");
          if (r > 0) requestAnimationFrame(tick);
        };
        tick();
      } else if (m.mode === "done") {
        if (m.mara) {
          setDoneInfo({
            title: "탈락!",
            text: `${Number(m.height).toFixed(1)}m · ${Number(m.time).toFixed(1)}초 버텼어요\n큰 화면에서 결과를 기다려요`,
          });
        } else {
          setDoneInfo({
            title: m.place === 1 ? "1등 완등!" : "완등!",
            text: `기록 ${Number(m.time).toFixed(2)}초\n큰 화면에서 결과를 기다려요`,
          });
        }
      }
    }

    channel.on("broadcast", { event: "msg" }, ({ payload }: { payload: Record<string, unknown> }) => {
      if (payload.t === "seat" && payload.profileId === profileId) {
        slotRef.current = payload.slot as 0 | 1 | 2;
        setSlot(payload.slot as 0 | 1 | 2);
        return;
      }
      if (payload.to !== slotRef.current) return;
      if (payload.t === "mode") {
        setPending(payload as ModeMsg);
        if (enabledRef.current) applyMode(payload as ModeMsg);
      } else if (payload.t === "fx") {
        const k = payload.k as string;
        if (k === "perfect") setJudge({ text: "PERFECT!", color: "#ffd23f" });
        else if (k === "good") setJudge({ text: "GOOD", color: "#9be36b" });
        else if (k === "miss") setJudge({ text: "MISS!", color: "#ff5a5a" });
        else if (k === "flow") setJudge({ text: "FLOW!", color: "#7ff0ff" });
        setTimeout(() => setJudge(null), 700);
      } else if (payload.t === "st") {
        setStats({
          m: `${(payload.m as number).toFixed(1)}m`,
          tm: (payload.tm as number).toFixed(1),
          c: payload.c as number,
          flow: !!payload.f,
        });
      } else if (payload.t === "signed_out") {
        setScreen("result");
        setResultHtml(JSON.stringify(payload.result));
      }
    });
    channel.subscribe(async (status: string) => {
      setConnected(status === "SUBSCRIBED");
      if (status === "SUBSCRIBED") {
        await channel.track({ name, preferredSlot: preferredSlot ?? undefined });
      }
    });

    window.SC_PAD = {
      get slot() {
        return slotRef.current;
      },
      sendDown() {
        channel.send({ type: "broadcast", event: "msg", payload: { t: "input", from: profileId, down: true } });
      },
      sendUp() {
        channel.send({ type: "broadcast", event: "msg", payload: { t: "input", from: profileId, down: false } });
      },
      sendStart() {
        channel.send({ type: "broadcast", event: "msg", payload: { t: "start", from: profileId } });
      },
    };

    return () => {
      supabase.removeChannel(channel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function enable() {
    enabledRef.current = true;
    setEnabled(true);
    if (pending) {
      setScreen(pending.mode as typeof screen);
    } else {
      setScreen("lobby");
    }
  }

  function gripDown() {
    if (screen !== "climb" && screen !== "ready") return;
    if (gripDownRef.current) return;
    gripDownRef.current = true;
    window.SC_PAD.sendDown();
    try {
      navigator.vibrate?.(12);
    } catch {}
  }
  function gripUp() {
    if (!gripDownRef.current) return;
    gripDownRef.current = false;
    window.SC_PAD.sendUp();
  }

  if (slot === 0) {
    return (
      <div className="scr on">
        <h2>자리가 다 찼어요</h2>
        <p style={{ color: "#fff" }}>1P, 2P 모두 입장했어요. 다음 판을 기다려 주세요.</p>
      </div>
    );
  }

  return (
    <>
      <div id="bar" className={connected ? "" : "off"}>
        <span id="badge">{slot === 2 ? "2P" : "1P"}</span>
        <span id="conn">{connected ? "큰 화면과 연결됨" : "연결하는 중…"}</span>
        <i id="lamp" />
      </div>
      <main>
        {screen === "intro" && (
          <section className="scr on" id="s-intro">
            <h2>스피드 클라이밍</h2>
            <div className="card">
              <p>
                버튼을 <b>꾹 누르면</b> 몸이 빙글 돌고,
                <br />
                손이 다음 홀드에 닿을 때 <b>손을 떼면</b> 잡아요.
                <br />
                반복해서 꼭대기 버저까지!
              </p>
            </div>
            <button className="btn" id="enable" onClick={enable}>
              참가하기
            </button>
            <p className="hint">진동이 켜져 있으면 잡을 때 손맛이 느껴져요</p>
          </section>
        )}
        {screen === "lobby" && (
          <section className="scr on" id="s-lobby">
            <h2>참가 완료!</h2>
            <p id="lobbyTxt" style={{ color: "#fff", whiteSpace: "pre-line" }}>
              {gmName && (
                <>
                  <b style={{ color: "#ffd23f" }}>{gmName} 모드</b>
                  <br />
                </>
              )}
              {slot === 1 ? "준비되면 시작!\n2P를 기다려도 돼요" : "둘 중 누구든\n시작을 누르면 대결!"}
            </p>
            <button className="btn" id="startG" onClick={() => window.SC_PAD.sendStart()}>
              시작!
            </button>
          </section>
        )}
        {screen === "ready" && (
          <section className="scr on" id="s-ready">
            <h2>준비!</h2>
            <div id="cnt">{countdown}</div>
            <div className="card">
              <p>
                <b>손을 떼고</b> 기다려요
                <br />
                &quot;GO!&quot; 전에 누르면 부정 출발 +0.5초
              </p>
            </div>
          </section>
        )}
        {screen === "climb" && (
          <section className="scr on" id="s-climb">
            <div id="stats">
              <div>
                높이
                <b id="stM">{stats.m}</b>
              </div>
              <div>
                시간
                <b id="stT">{stats.tm}</b>
              </div>
              <div>
                콤보
                <b id="stC">{stats.c}</b>
              </div>
            </div>
            <div id="judge" style={{ color: judge?.color }}>
              {judge?.text ?? ""}
            </div>
            <button
              className={`grip${stats.flow ? " flow" : ""}`}
              id="grip"
              onPointerDown={(e) => {
                e.preventDefault();
                gripDown();
              }}
              onPointerUp={gripUp}
              onPointerCancel={gripUp}
            >
              꾹 누르기
              <small>손이 홀드에 닿으면 떼요!</small>
            </button>
          </section>
        )}
        {screen === "done" && doneInfo && (
          <section className="scr on" id="s-done">
            <h2 id="doneH">{doneInfo.title}</h2>
            <div className="card">
              <p id="doneTxt" style={{ whiteSpace: "pre-line" }}>
                {doneInfo.text}
              </p>
            </div>
          </section>
        )}
        {screen === "spec" && (
          <section className="scr on" id="s-spec">
            <h2>이번 판은 구경!</h2>
            <p style={{ color: "#fff" }}>다음 판에 같이 해요</p>
          </section>
        )}
        {screen === "wait" && (
          <section className="scr on" id="s-wait">
            <h2>잠깐만요</h2>
            <p style={{ color: "#fff" }}>큰 화면을 봐 주세요</p>
          </section>
        )}
        {screen === "result" && (
          <section className="scr on" id="s-result">
            <div className="card res" id="resCard" dangerouslySetInnerHTML={{ __html: resultHtml }} />
            <p style={{ color: "#fff" }}>다음 판은 큰 화면의 QR을 찍어 주세요</p>
          </section>
        )}
        {screen === "out" && (
          <section className="scr on" id="s-out">
            <h2>참가 종료</h2>
            <p style={{ color: "#fff" }}>다음 판은 큰 화면의 QR을 찍어 주세요</p>
          </section>
        )}
      </main>
    </>
  );
}
```

**알려진 단순화:** 원본의 결과 화면(`#resCard`)은 순위·구간기록·퍼펙트/굿 카운트를 꾸민 HTML을 만들어 보여주는데, 위 초안은 `JSON.stringify`로만 채워 뒀다. 원본 `pad.html` 167~178번째 줄의 `$('resCard').innerHTML=...` 템플릿(모드별 분기 포함)을 그대로 가져와 `resultHtml`을 만드는 함수로 바꿔야 한다 — 이 작업은 **Step 3**에서 마무리한다.

- [ ] **Step 3: 결과 화면 템플릿 포팅 (모드별 분기 포함)**

`applyMode`와 `signed_out` 처리 사이, `onSignedOut` 관련 로직에 원본 pad.html의 아래 템플릿(167~178번째 줄, 마라톤/루트 파인딩 분기 포함)을 그대로 옮긴 함수를 추가한다:

```tsx
function buildResultHtml(m: {
  solo?: boolean;
  gm?: string;
  fin: boolean;
  rank: number;
  time: number;
  height: number;
  score: number;
  split5: number | null;
  split10: number | null;
  perfect: number;
  good: number;
  falls: number;
  grabs: number;
  best: number | null;
  combo: number;
  todayRank?: number;
  todayOf?: number;
  allRank?: number;
  isNew?: boolean;
}): string {
  const mara = m.gm === "marathon";
  const rf = m.gm === "route";
  const rib = m.solo
    ? mara
      ? "마라톤 기록"
      : m.fin
        ? "완등 성공!"
        : "도전 기록"
    : m.rank === 1
      ? "승리!"
      : m.rank === 0
        ? "무승부!"
        : "아깝다!";
  const rec = mara
    ? `${Number(m.height).toFixed(1)}<small>m</small>`
    : m.fin
      ? `${Number(m.time).toFixed(2)}<small>초</small>`
      : `${Number(m.height).toFixed(1)}<small>m</small>`;
  const row1 = mara
    ? `<div class="row">버틴 시간 · 점수<b>${Number(m.time).toFixed(1)}초 · ${Number(m.score).toLocaleString()}점</b></div>`
    : rf
      ? `<div class="row">잡은 홀드 · 가장 빠른 길<b>${m.grabs}개 · ${m.best ?? "-"}개</b></div>`
      : `<div class="row">5m · 10m 구간<b>${m.split5 != null ? m.split5.toFixed(2) : "-"} · ${m.split10 != null ? m.split10.toFixed(2) : "-"}</b></div>`;
  const rankBlock = m.todayRank
    ? m.isNew
      ? `<div class="rkp">🏆 역대 1등 새 기록!</div>`
      : `<div class="rkp">오늘 <b>${m.todayRank}위</b> / ${m.todayOf}명 · 역대 <b>${m.allRank}위</b></div>`
    : "";
  return `<div class="rib">${rib}</div><div class="rec">${rec}</div>
   ${row1}
   <div class="row">퍼펙트 · 굿<b>${m.perfect} · ${m.good}</b></div><div class="row">${mara ? "잡은 홀드" : "추락"} · 최고 콤보<b>${mara ? m.grabs : m.falls} · ${m.combo}</b></div>
   ${rankBlock}`;
}
```

그리고 `signed_out` 처리 분기를:

```tsx
      } else if (payload.t === "signed_out") {
        setScreen("result");
        setResultHtml(JSON.stringify(payload.result));
      }
```

다음으로 바꾼다:

```tsx
      } else if (payload.t === "signed_out") {
        const result = payload.result as Parameters<typeof buildResultHtml>[0] | null;
        setScreen(result ? "result" : "out");
        if (result) setResultHtml(buildResultHtml(result));
      }
```

- [ ] **Step 4: 린트/타입 확인**

Run: `npm run lint && npx tsc --noEmit`
Expected: 에러 없음

- [ ] **Step 5: 커밋**

```bash
git add src/app/games/speed-climbing/pad/PadClient.tsx public/games/speed-climbing/pad.css
git commit -m "feat: 스피드 클라이밍 폰 컨트롤러 브릿지(PadClient) 추가"
```

---

### Task 8: 페이지 라우트 2개 연결

**Files:**
- Create: `src/app/games/speed-climbing/page.tsx`
- Create: `src/app/games/speed-climbing/pad/page.tsx`
- Create: `src/app/games/speed-climbing/layout.tsx`

- [ ] **Step 1: 키오스크 CSS를 불러올 레이아웃 작성**

`KioskClient`와 `PadClient`가 서로 다른 CSS(`index.css` vs `pad.css`)를 쓰므로, 공통 레이아웃 대신 각 `page.tsx`에서 `import`로 직접 불러온다 — 별도 `layout.tsx`는 만들지 않는다. (이 Step은 건너뛴다. 아래 Step 2, 3에서 각 page.tsx가 알맞은 css를 import한다.)

- [ ] **Step 2: 키오스크 페이지**

```tsx
// src/app/games/speed-climbing/page.tsx
import KioskClient from "./KioskClient";
import "../../../../public/games/speed-climbing/index.css";

export default function SpeedClimbingKioskPage() {
  return <KioskClient />;
}
```

(Next.js는 `app/` 바깥의 CSS를 상대 경로로 import할 수 있다. 만약 번들러가 `public/` 아래 CSS의 상대 import를 거부하면, 대신 `src/app/games/speed-climbing/index.css`에 **같은 내용**을 복사해 두고 `import "./index.css";`로 바꾼다 — Task 6 Step 3에서 만든 `public/games/speed-climbing/index.css`는 그 경우 삭제한다. 빌드해보고 에러가 나면 이 대안으로 전환한다.)

- [ ] **Step 3: 폰 페이지 (로그인 게이트)**

```tsx
// src/app/games/speed-climbing/pad/page.tsx
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import PadClient from "./PadClient";
import "../../../../../public/games/speed-climbing/pad.css";

export default async function SpeedClimbingPadPage({
  searchParams,
}: {
  searchParams: Promise<{ room?: string; p?: string }>;
}) {
  const { room, p } = await searchParams;
  const roomCode = room ?? "";
  const preferredSlot = p === "1" ? 1 : p === "2" ? 2 : null;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    const next = `/games/speed-climbing/pad?room=${encodeURIComponent(roomCode)}${p ? `&p=${p}` : ""}`;
    redirect(`/login?next=${encodeURIComponent(next)}`);
  }

  const { data: profile } = await supabase.from("profiles").select("name").eq("id", user.id).single();

  if (!roomCode) {
    return (
      <div style={{ padding: 40, color: "#fff", textAlign: "center" }}>
        잘못된 접속이에요. 큰 화면의 QR을 다시 찍어 주세요.
      </div>
    );
  }

  return (
    <PadClient profileId={user.id} name={profile?.name ?? "회원"} roomCode={roomCode} preferredSlot={preferredSlot} />
  );
}
```

- [ ] **Step 4: 빌드 확인**

Run: `npm run build`
Expected: `/games/speed-climbing`, `/games/speed-climbing/pad` 라우트가 정상적으로 빌드됨. CSS import 경로 에러가 나면 Step 2의 대안(앱 폴더 안으로 CSS 복사)으로 전환한다.

- [ ] **Step 5: 커밋**

```bash
git add src/app/games/speed-climbing/page.tsx src/app/games/speed-climbing/pad/page.tsx
git commit -m "feat: 스피드 클라이밍 키오스크/폰 페이지 라우트 연결"
```

---

### Task 9: 전체 린트/빌드 재확인

- [ ] **Step 1: 린트**

Run: `npm run lint`
Expected: 기존에 있던 `isDone` 경고 1개 외에 새 에러/경고 없음

- [ ] **Step 2: 빌드**

Run: `npm run build`
Expected: `✓ Compiled successfully`, `/games/speed-climbing`·`/games/speed-climbing/pad`·`/api/speed-climbing/records` 모두 라우트 목록에 출력

---

### Task 10: 수동 동작 확인

자동화 테스트가 없으므로 브라우저 3개 창(키오스크 역할 1개, 폰 역할 2개 — 각각 다른 로그인 계정 또는 시크릿 창)으로 확인한다.

- [ ] **Step 1: 키오스크 화면 확인**

`npm run dev`로 개발 서버를 켜고 `http://localhost:3000/games/speed-climbing` 접속.
확인: 사이트 헤더/하단 탭바 없이 전체화면 캔버스만 보이는지, 로비에 QR과 "폰으로 찍으세요" 안내가 뜨는지, 배경음악이 (화면 클릭 후) 나오는지.

- [ ] **Step 2: 폰 1대 참가**

QR의 URL을 복사해 다른 브라우저 창(다른 계정으로 로그인된)에 붙여넣기.
확인: 로그인 안 돼 있으면 `/login`으로 갔다가 로그인 후 자동으로 폰 화면으로 돌아오는지, "참가하기" 누르면 로비 화면으로 전환되는지, 키오스크 로비에 "1P 참가!"가 뜨는지.

- [ ] **Step 3: 폰 2대 참가 + 시작**

두 번째 브라우저 창(다른 계정)으로 같은 QR URL 접속 → 2P로 배정되는지 확인. 아무 폰에서나 "시작!" 누르면 키오스크가 레이스를 시작하는지.

- [ ] **Step 4: 조작 확인**

폰의 "꾹 누르기" 버튼을 누르고 있다가 떼면 키오스크 화면 속 캐릭터가 회전하다 다음 홀드를 잡는지 확인. PERFECT/GOOD/MISS 판정과 진동(지원 기기)이 오는지.

- [ ] **Step 5: 완주 + 기록 저장 확인**

한 명이 꼭대기까지 올라가 버저를 치면: 결과 화면이 뜨는지, Supabase 대시보드에서 `speed_climbing_plays` 테이블에 행이 추가됐는지(`profile_id`가 올바른 로그인 유저로 들어갔는지), 로비로 돌아왔을 때 랭킹판에 방금 기록이 반영되는지.

- [ ] **Step 6: 새 라운드로 QR이 바뀌는지 확인**

라운드 종료 후 로비의 QR/URL이 이전 판과 다른 코드로 바뀌었는지 확인 (같은 탭을 새로고침하지 않고 연속 플레이했을 때).

- [ ] **Step 7: 마라톤·루트 파인딩 모드 확인**

로비에서 모드 버튼(또는 키보드 M)으로 마라톤으로 전환 → 혼자 플레이해서 일부러 미스하거나 흔들리는 홀드에서 버텨서 탈락 → 결과 화면에 "탈락!"과 버틴 시간/점수가 보이는지, `speed_climbing_plays`에 `game_mode='marathon'`으로 저장되는지 확인. 루트 파인딩도 전환해서 완주 후 결과 화면에 "잡은 홀드 · 가장 빠른 길"이 보이는지, `game_mode='route'`로 저장되는지 확인. 각 모드의 로비 랭킹판이 서로 다른 목록을 보여주는지도 확인.

---

### Task 11: 최종 커밋 확인

- [ ] **Step 1: 전체 변경 파일 점검**

Run: `git log --oneline -10 && git status`
Expected: Task 1~8에서 각각 커밋한 내역이 순서대로 보이고, working tree가 깨끗함 (의도치 않은 미커밋 변경 없음)

## 완료 기준

- [ ] `npm run lint`, `npm run build` 통과
- [ ] Task 10의 수동 확인 6단계 모두 통과
- [ ] `speed_climbing_plays` 테이블에 실제 플레이 기록이 로그인 회원의 `profile_id`와 함께 저장됨
- [ ] 모든 변경 사항 커밋 완료
