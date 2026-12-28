-- 회원이 API를 직접 호출해 스스로 완등을 승인하거나 권한/회원권을 바꾸지 못하게 막는다.
-- "본인 행 전체 수정" RLS 정책은 컬럼을 구분하지 못하므로 트리거로 보호한다.
--
-- main(현재 운영 코드)에서도 일지 작성, 완등요청, 메모, 관리자 처리는 그대로 동작한다.
-- 달라지는 점: 회원이 "이미 승인된" 기록을 수정·삭제할 수 없게 된다 (메모는 가능).

CREATE OR REPLACE FUNCTION public.guard_exercise_log_writes()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  protected TEXT[] := ARRAY['memo', 'updated_at'];
BEGIN
  IF COALESCE(auth.role(), '') NOT IN ('authenticated', 'anon') OR public.is_admin() THEN
    RETURN CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
  END IF;

  IF TG_OP = 'DELETE' THEN
    IF OLD.is_completed THEN
      RAISE EXCEPTION '승인된 완등 기록은 삭제할 수 없습니다.' USING ERRCODE = '42501';
    END IF;
    RETURN OLD;
  END IF;

  IF TG_OP = 'INSERT' THEN
    IF NEW.is_completed OR NEW.rejected_at IS NOT NULL OR NEW.reviewed_at IS NOT NULL OR NEW.reviewed_by IS NOT NULL THEN
      RAISE EXCEPTION '완등 승인은 관리자만 할 수 있습니다.' USING ERRCODE = '42501';
    END IF;
    RETURN NEW;
  END IF;

  IF OLD.is_completed AND (to_jsonb(NEW) - protected) IS DISTINCT FROM (to_jsonb(OLD) - protected) THEN
    RAISE EXCEPTION '승인된 완등 기록은 메모만 수정할 수 있습니다.' USING ERRCODE = '42501';
  END IF;
  IF NEW.is_completed IS DISTINCT FROM OLD.is_completed
     OR NEW.rejected_at IS DISTINCT FROM OLD.rejected_at
     OR NEW.reviewed_at IS DISTINCT FROM OLD.reviewed_at
     OR NEW.reviewed_by IS DISTINCT FROM OLD.reviewed_by THEN
    RAISE EXCEPTION '완등 승인은 관리자만 할 수 있습니다.' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_guard_exercise_logs
  BEFORE INSERT OR UPDATE OR DELETE ON public.exercise_logs
  FOR EACH ROW EXECUTE FUNCTION public.guard_exercise_log_writes();
CREATE TRIGGER trg_guard_outdoor_exercise_logs
  BEFORE INSERT OR UPDATE OR DELETE ON public.outdoor_exercise_logs
  FOR EACH ROW EXECUTE FUNCTION public.guard_exercise_log_writes();

CREATE OR REPLACE FUNCTION public.guard_profile_writes()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF COALESCE(auth.role(), '') NOT IN ('authenticated', 'anon') OR public.is_admin() THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    IF NEW.role IS DISTINCT FROM 'member' OR NEW.seller_status = 'approved' OR NEW.membership_start IS NOT NULL OR NEW.membership_end IS NOT NULL THEN
      RAISE EXCEPTION '권한과 회원권은 관리자만 정할 수 있습니다.' USING ERRCODE = '42501';
    END IF;
    RETURN NEW;
  END IF;

  IF NEW.role IS DISTINCT FROM OLD.role
     OR NEW.membership_start IS DISTINCT FROM OLD.membership_start
     OR NEW.membership_end IS DISTINCT FROM OLD.membership_end
     OR NEW.membership_paused IS DISTINCT FROM OLD.membership_paused
     OR NEW.membership_paused_at IS DISTINCT FROM OLD.membership_paused_at
     OR NEW.title_challenge_id IS DISTINCT FROM OLD.title_challenge_id
     OR NEW.title_score_tier IS DISTINCT FROM OLD.title_score_tier
     OR (NEW.seller_status = 'approved' AND OLD.seller_status IS DISTINCT FROM 'approved') THEN
    RAISE EXCEPTION '권한, 회원권, 칭호, 판매자 승인은 직접 바꿀 수 없습니다.' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_guard_profiles
  BEFORE INSERT OR UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.guard_profile_writes();
