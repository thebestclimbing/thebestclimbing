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
