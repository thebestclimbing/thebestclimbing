-- 시즌별 점수 규칙
-- 1) stack_points: 승인된 완등마다 점수를 쌓는 시즌. 이미 있던 2026년 시즌만 예전 규칙(코스당 한 번)으로 남긴다.
-- 2) point_formula: 실내 코스 점수 계산식. 점수 = 홀드 수 + 기본점수 + 기본점수 × 가중치%
--    {"base": {"5.9": 0, "10": 100, ...}, "weight": {"a": 0, "b": 10, ...}}
-- 추가만 하는 변경이라 지금 운영 코드가 돌고 있는 상태에서 적용해도 동작이 바뀌지 않는다.

CREATE OR REPLACE FUNCTION public.valid_point_formula(f JSONB)
RETURNS BOOLEAN
LANGUAGE sql
IMMUTABLE
SET search_path = public
AS $$
  SELECT COALESCE(
    (SELECT bool_and(jsonb_typeof(f->'base'->k) = 'number' AND (f->'base'->>k)::numeric BETWEEN 0 AND 100000)
       FROM unnest(ARRAY['5.9', '10', '11', '12', '13']) k)
    AND
    (SELECT bool_and(jsonb_typeof(f->'weight'->k) = 'number' AND (f->'weight'->>k)::numeric BETWEEN 0 AND 1000)
       FROM unnest(ARRAY['a', 'b', 'c', 'd']) k),
    FALSE)
$$;

CREATE OR REPLACE FUNCTION public.formula_point(f JSONB, grade_value TEXT, grade_detail TEXT, hold_count INTEGER)
RETURNS INTEGER
LANGUAGE sql
IMMUTABLE
SET search_path = public
AS $$
  SELECT hold_count + round((f->'base'->>grade_value)::numeric * (100 + (f->'weight'->>grade_detail)::numeric) / 100)::integer
$$;

ALTER TABLE public.rank_seasons
  ADD COLUMN stack_points BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN point_formula JSONB;

UPDATE public.rank_seasons SET stack_points = FALSE WHERE year <= 2026;

ALTER TABLE public.rank_seasons
  ADD CONSTRAINT rank_seasons_point_formula_check
  CHECK (point_formula IS NULL OR (rank_type = 'indoor' AND stack_points AND public.valid_point_formula(point_formula)));

COMMENT ON COLUMN public.rank_seasons.stack_points IS '승인된 완등마다 코스 점수 × (왕복 횟수 + 1)을 쌓는 시즌. FALSE면 코스당 한 번';
COMMENT ON COLUMN public.rank_seasons.point_formula IS '실내 코스 점수 계산식. NULL이면 시즌 점수를 직접 입력';

-- 새 실내 시즌은 직전 시즌의 계산식을 이어받는다
CREATE OR REPLACE FUNCTION public.inherit_point_formula()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.rank_type = 'indoor' AND NEW.stack_points AND NEW.point_formula IS NULL THEN
    SELECT point_formula INTO NEW.point_formula
    FROM rank_seasons
    WHERE rank_type = 'indoor' AND point_formula IS NOT NULL
      AND (year, start_month) < (NEW.year, NEW.start_month)
    ORDER BY year DESC, start_month DESC
    LIMIT 1;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_rank_seasons_inherit_formula
  BEFORE INSERT ON public.rank_seasons
  FOR EACH ROW EXECUTE FUNCTION public.inherit_point_formula();

-- 계산식이 있는 시즌의 코스 점수는 언제나 계산한 값으로 저장된다
CREATE OR REPLACE FUNCTION public.apply_point_formula()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  computed INTEGER;
BEGIN
  SELECT formula_point(s.point_formula, r.grade_value::text, r.grade_detail::text, r.hold_count) INTO computed
  FROM rank_seasons s, routes r
  WHERE s.id = NEW.season_id AND r.id = NEW.route_id AND s.point_formula IS NOT NULL;
  IF computed IS NOT NULL THEN
    NEW.rank_point := computed;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_route_season_points_formula
  BEFORE INSERT OR UPDATE ON public.route_season_points
  FOR EACH ROW EXECUTE FUNCTION public.apply_point_formula();

-- 계산식을 저장하면 그 시즌에 든 코스를 한 번에 다시 계산한다 (값은 위 트리거가 정한다)
CREATE OR REPLACE FUNCTION public.recalculate_season_points()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  UPDATE route_season_points SET updated_at = now() WHERE season_id = NEW.id;
  RETURN NULL;
END;
$$;

CREATE TRIGGER trg_rank_seasons_recalculate
  AFTER UPDATE OF point_formula ON public.rank_seasons
  FOR EACH ROW
  WHEN (NEW.point_formula IS NOT NULL AND NEW.point_formula IS DISTINCT FROM OLD.point_formula)
  EXECUTE FUNCTION public.recalculate_season_points();

-- 코스의 난이도나 홀드 수를 고치면 진행 중이거나 앞으로 올 시즌만 다시 계산한다. 끝난 시즌은 그대로 둔다.
CREATE OR REPLACE FUNCTION public.recalculate_route_points()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  today DATE := (now() AT TIME ZONE 'Asia/Seoul')::date;
BEGIN
  UPDATE route_season_points p SET updated_at = now()
  FROM rank_seasons s
  WHERE p.route_id = NEW.id AND s.id = p.season_id AND s.point_formula IS NOT NULL
    AND (s.year, s.end_month) >= (EXTRACT(YEAR FROM today)::int, EXTRACT(MONTH FROM today)::int);
  RETURN NULL;
END;
$$;

CREATE TRIGGER trg_routes_recalculate
  AFTER UPDATE OF hold_count, grade_value, grade_detail ON public.routes
  FOR EACH ROW
  WHEN ((NEW.hold_count, NEW.grade_value, NEW.grade_detail) IS DISTINCT FROM (OLD.hold_count, OLD.grade_value, OLD.grade_detail))
  EXECUTE FUNCTION public.recalculate_route_points();

NOTIFY pgrst, 'reload schema';
