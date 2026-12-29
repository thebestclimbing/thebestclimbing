-- 가중치는 기본점수가 아니라 홀드 수의 %다. 점수 = 홀드 수 + 기본점수 + 홀드 수 × 가중치%
CREATE OR REPLACE FUNCTION public.formula_point(f JSONB, grade_value TEXT, grade_detail TEXT, hold_count INTEGER)
RETURNS INTEGER
LANGUAGE sql
IMMUTABLE
SET search_path = public
AS $$
  SELECT round((f->'base'->>grade_value)::numeric + hold_count * (100 + (f->'weight'->>grade_detail)::numeric) / 100)::integer
$$;

-- 이미 계산식을 저장한 시즌을 다시 계산한다 (값은 trg_route_season_points_formula가 정한다)
UPDATE public.route_season_points p SET updated_at = now()
FROM public.rank_seasons s
WHERE s.id = p.season_id AND s.point_formula IS NOT NULL;
