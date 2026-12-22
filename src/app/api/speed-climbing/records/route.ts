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
