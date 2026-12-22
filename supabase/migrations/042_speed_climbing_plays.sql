CREATE TABLE speed_climbing_plays (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  profile_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  game_mode TEXT NOT NULL CHECK (game_mode IN ('speed', 'marathon', 'route')),
  mode SMALLINT NOT NULL CHECK (mode IN (1, 2)),
  round_result TEXT NOT NULL CHECK (round_result IN ('done', 'quit')),
  is_completed BOOLEAN NOT NULL DEFAULT FALSE,
  time_sec NUMERIC,
  height_m NUMERIC NOT NULL DEFAULT 0,
  split5_sec NUMERIC,
  split10_sec NUMERIC,
  perfect_count INTEGER NOT NULL DEFAULT 0,
  good_count INTEGER NOT NULL DEFAULT 0,
  miss_count INTEGER NOT NULL DEFAULT 0,
  falls_count INTEGER NOT NULL DEFAULT 0,
  max_combo INTEGER NOT NULL DEFAULT 0,
  flow_count INTEGER NOT NULL DEFAULT 0,
  false_start BOOLEAN NOT NULL DEFAULT FALSE,
  grabs_count INTEGER,
  best_hops INTEGER,
  played_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE speed_climbing_plays ENABLE ROW LEVEL SECURITY;

-- 랭킹판은 키오스크(비로그인)에서도 보여야 하므로 전체 공개 조회 허용.
-- 쓰기는 /api/speed-climbing/records 가 admin client로만 수행 (별도 insert 정책 없음 = 일반 클라이언트는 쓰기 불가).
CREATE POLICY "speed_climbing_plays_select_all" ON speed_climbing_plays
  FOR SELECT
  USING (true)
