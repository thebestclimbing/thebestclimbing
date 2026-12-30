-- 회원권 만료 알림(일주일 전, 하루 전)을 알림 종류에 추가한다.
ALTER TABLE public.push_settings DROP CONSTRAINT push_settings_off_kinds_check,
  ADD CONSTRAINT push_settings_off_kinds_check CHECK (off_kinds <@ ARRAY['review', 'title', 'membership', 'news', 'request']);
ALTER TABLE public.push_auto_settings DROP CONSTRAINT push_auto_settings_kind_check,
  ADD CONSTRAINT push_auto_settings_kind_check CHECK (kind IN ('review', 'title', 'membership', 'request'));
ALTER TABLE public.push_messages DROP CONSTRAINT push_messages_kind_check,
  ADD CONSTRAINT push_messages_kind_check CHECK (kind IN ('review', 'title', 'membership', 'news', 'request'));

-- 매일 도는 알림 작업이 두 번 불려도 한 번만 보내게 하는 표시. 한국 날짜마다 한 줄
CREATE TABLE public.push_daily_runs (
  run_on DATE PRIMARY KEY,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.push_daily_runs ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.push_daily_runs FROM anon, authenticated;
GRANT ALL ON public.push_daily_runs TO service_role;

NOTIFY pgrst, 'reload schema';
