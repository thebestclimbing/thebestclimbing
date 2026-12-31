-- 회원이 고른 클라이머 색. 예: {"hat": "#ff86b8", "shoes": "#33373d"}. 고르지 않은 부위는 넣지 않는다.
-- 부위와 색 형식은 앱(src/lib/gamification/look.ts)에서 한 번 더 거른다.
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS climber_look JSONB NOT NULL DEFAULT '{}'::jsonb;

ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_climber_look_check;
ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_climber_look_check
  CHECK (jsonb_typeof(climber_look) = 'object' AND length(climber_look::text) <= 300);

NOTIFY pgrst, 'reload schema';
