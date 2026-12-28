-- 리뉴얼 1단계: 클라이머 캐릭터 + 스탬프 + 챌린지/칭호 + 완등 인증(반려)
-- 추가만 하는 변경이라 기존(main) 코드가 돌고 있는 상태에서 적용해도 동작이 바뀌지 않는다.
-- 스펙: docs/superpowers/specs/2026-12-28-climber-stamp-challenge-design.md

-- 1. 챌린지 정의
CREATE TABLE public.challenges (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,                       -- 칭호 (예: 분식 마스터)
  description TEXT NOT NULL DEFAULT '',      -- 조건 설명 (예: 분식 코스 5개 완등)
  message TEXT NOT NULL DEFAULT '',          -- 달성 문구 (예: 오늘 저녁은 분식이다)
  kind TEXT NOT NULL DEFAULT 'praise' CHECK (kind IN ('praise', 'tease')),
  condition JSONB NOT NULL,                  -- src/lib/gamification/evaluate.ts 의 ChallengeCondition
  badge_key TEXT,                            -- src/lib/gamification/art.ts 의 배지 키
  publish_at TIMESTAMPTZ,                    -- NULL = 비공개(초안)
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2. 회원별 달성 기록
CREATE TABLE public.challenge_achievements (
  profile_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  challenge_id UUID NOT NULL REFERENCES public.challenges(id) ON DELETE CASCADE,
  achieved_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (profile_id, challenge_id)
);
CREATE INDEX idx_challenge_achievements_challenge ON public.challenge_achievements(challenge_id);

-- 3. 완등 승인/반려 결과 안내 (다음 접속 때 팝업)
CREATE TABLE public.member_notices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('approved', 'rejected')),
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  seen_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_member_notices_unseen ON public.member_notices(profile_id, created_at) WHERE seen_at IS NULL;

-- 4. 회원: 캐릭터, 대표 칭호, 놀림 칭호 받기
ALTER TABLE public.profiles
  ADD COLUMN climber_type TEXT CHECK (climber_type IN ('female', 'male')),
  ADD COLUMN title_challenge_id UUID REFERENCES public.challenges(id) ON DELETE SET NULL,
  ADD COLUMN title_score_tier SMALLINT CHECK (title_score_tier BETWEEN 0 AND 4),
  ADD COLUMN allow_tease BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN challenges_synced_at TIMESTAMPTZ,
  ADD CONSTRAINT profiles_single_title CHECK (title_challenge_id IS NULL OR title_score_tier IS NULL);

-- 5. 완등 처리 기록. 상태는 기존 컬럼을 그대로 쓴다.
--    대기 = completion_requested, 승인 = is_completed, 반려 = rejected_at IS NOT NULL
--    reviewed_by에는 일부러 FK를 걸지 않는다. profiles로 가는 FK가 둘이 되면
--    기존 코드의 profile:profiles(...) 조인이 모호해져(PGRST201) 운영 화면이 깨진다.
ALTER TABLE public.exercise_logs
  ADD COLUMN rejected_at TIMESTAMPTZ,
  ADD COLUMN reviewed_at TIMESTAMPTZ,
  ADD COLUMN reviewed_by UUID;
ALTER TABLE public.outdoor_exercise_logs
  ADD COLUMN rejected_at TIMESTAMPTZ,
  ADD COLUMN reviewed_at TIMESTAMPTZ,
  ADD COLUMN reviewed_by UUID;

-- 6. 코스: 완등 모션, 스탬프 그림, 보관
ALTER TABLE public.routes
  ADD COLUMN motion_key TEXT,
  ADD COLUMN stamp_key TEXT,
  ADD COLUMN archived_at TIMESTAMPTZ;

-- 7. 권한: 읽기는 본인/공개분만, 쓰기는 서버(service_role)만
ALTER TABLE public.challenges ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.challenge_achievements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.member_notices ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.challenges, public.challenge_achievements, public.member_notices FROM anon, authenticated;
GRANT SELECT ON public.challenges, public.challenge_achievements, public.member_notices TO authenticated;
GRANT ALL ON public.challenges, public.challenge_achievements, public.member_notices TO service_role;

CREATE POLICY "공개된 챌린지 조회" ON public.challenges
  FOR SELECT TO authenticated USING (publish_at <= now() OR public.is_admin());
CREATE POLICY "내 챌린지 달성 조회" ON public.challenge_achievements
  FOR SELECT TO authenticated USING (auth.uid() = profile_id);
CREATE POLICY "내 안내 조회" ON public.member_notices
  FOR SELECT TO authenticated USING (auth.uid() = profile_id);

-- 8. 디자인 시안(5-3)의 챌린지 13종. 전부 비공개 초안으로 넣고 관리자가 확인 후 공개한다.
INSERT INTO public.challenges (sort_order, title, description, message, kind, badge_key, condition) VALUES
  (1,  '언제까지 아장아장', '같은 10a 연속 5번',      '이제 다른 코스도 걸어볼까요?', 'tease',  'b01', '{"type":"same_route_streak","count":5,"gradeMin":"10a","gradeMax":"10a"}'),
  (2,  '베스트 찍먹왕',     '코스 10개 도전',         '일단 다 찍어 먹어봤어요',       'praise', 'b02', '{"type":"tried_routes","count":10}'),
  (3,  '칠전팔기',          '7번 넘게 도전 끝 완등',  '넘어져도 벌떡!',                'praise', 'b03', '{"type":"persistent","attempts":7}'),
  (4,  '꾸준왕',            '한 달 12번 출석',        '벽이 먼저 알아봐요',            'praise', 'b04', '{"type":"attendance_month","count":12}'),
  (6,  '직벽 편식쟁이',     '직벽만 연속 10번',       '오버벽도 맛있어요',             'tease',  'b06', '{"type":"wall_streak","wallTypes":["vertical"],"count":10}'),
  (7,  '고난도 사냥꾼',     '11a 이상 3개 완등',      '어려울수록 신나는 사람',        'praise', 'b07', '{"type":"completed_routes","count":3,"gradeMin":"11a"}'),
  (8,  '거의 다 왔는데',    '3홀드 남기고 3번',       '딱 세 홀드가 문제예요',         'tease',  'b08', '{"type":"near_miss","remaining":3,"count":3}'),
  (9,  '중력 파괴자',       '오버벽 5개 완등',        '중력이 뭐예요?',                'praise', 'b09', '{"type":"completed_routes","count":5,"wallTypes":["overhang","extreme_overhang"]}'),
  (10, '개척자',            '새 코스 첫 완등',        '내가 제일 먼저 올랐어요',       'praise', 'b10', '{"type":"first_ascent","count":1}'),
  (11, '스탬프 부자',       '스탬프 20개',            '모으는 재미를 아는 사람',       'praise', 'b11', '{"type":"completed_routes","count":20}'),
  (13, '시작이 반',         '10a 코스 4개 완등',      '벌써 반이나 왔어요',            'praise', 'b13', '{"type":"completed_routes","count":4,"gradeMin":"10a","gradeMax":"10a"}');

-- 코스 이름으로 연결되는 2종. 이름이 맞는 코스가 전부 있을 때만 넣는다.
INSERT INTO public.challenges (sort_order, title, description, message, kind, badge_key, condition)
SELECT 5, '분식 마스터', '분식 코스 5개 완등', '오늘 저녁은 분식이다', 'praise', 'b05',
       jsonb_build_object('type', 'routes_all', 'routeIds', jsonb_agg(id))
FROM public.routes WHERE name IN ('김밥', '단무지', '떡볶이', '만두', '튀김')
HAVING count(DISTINCT name) = 5;

INSERT INTO public.challenges (sort_order, title, description, message, kind, badge_key, condition)
SELECT 12, '껌빽 정복자', '껌빽(12a) 완등', '한번 붙으면 끝까지', 'praise', 'b12',
       jsonb_build_object('type', 'routes_all', 'routeIds', jsonb_agg(id))
FROM public.routes WHERE name = '껌빽'
HAVING count(*) > 0;

NOTIFY pgrst, 'reload schema';
