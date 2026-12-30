-- 푸시 알림: 알림 받을 기기, 회원별로 끈 알림 종류, 센터 전체 자동 알림 설정, 보낸 알림 기록
-- 추가만 하는 변경이라 기존 코드가 돌고 있어도 동작이 바뀌지 않는다. 읽기와 쓰기는 모두 서버(service_role)만 한다.

CREATE TABLE public.push_subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  -- 브라우저가 준 주소. 기기(브라우저)마다 하나라서 같은 기기에서 다른 회원이 켜면 주인이 바뀐다
  endpoint TEXT NOT NULL UNIQUE,
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_push_subscriptions_profile ON public.push_subscriptions(profile_id);

-- 행이 없으면 모든 종류를 받는다
CREATE TABLE public.push_settings (
  profile_id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  off_kinds TEXT[] NOT NULL DEFAULT '{}' CHECK (off_kinds <@ ARRAY['review', 'title', 'news', 'request']),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 센터 전체에서 끄고 켜는 자동 알림. 행이 없으면 켜진 것으로 본다
CREATE TABLE public.push_auto_settings (
  kind TEXT PRIMARY KEY CHECK (kind IN ('review', 'title', 'request')),
  enabled BOOLEAN NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 보낸 알림 기록 (자동 알림 포함)
CREATE TABLE public.push_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  kind TEXT NOT NULL CHECK (kind IN ('review', 'title', 'news', 'request')),
  title TEXT NOT NULL,
  body TEXT NOT NULL DEFAULT '',
  -- 예: 전체, 관리자, 홍길동, 홍길동 외 2명
  target TEXT NOT NULL,
  -- 알림이 나간 회원 수와, 한 기기에도 보내지 못한 회원 수
  sent_count INTEGER NOT NULL DEFAULT 0,
  failed_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_push_messages_created ON public.push_messages(created_at DESC);

ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.push_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.push_auto_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.push_messages ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.push_subscriptions, public.push_settings, public.push_auto_settings, public.push_messages FROM anon, authenticated;
GRANT ALL ON public.push_subscriptions, public.push_settings, public.push_auto_settings, public.push_messages TO service_role;

NOTIFY pgrst, 'reload schema';
