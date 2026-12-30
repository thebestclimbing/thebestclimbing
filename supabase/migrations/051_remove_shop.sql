-- 상점 기능 제거. 상점 코드가 빠진 버전을 배포한 뒤에 실행한다. 지운 데이터는 되돌릴 수 없다.
-- CASCADE를 쓰지 않으므로 예상 못 한 연결이 있으면 아무것도 지우지 않고 멈춘다.
-- 비어 있는 product-images 버킷은 SQL로 지울 수 없어 Storage API(또는 대시보드)에서 지운다.
BEGIN;

-- 회원 정보 보호 함수에서 판매자 상태를 뺀다 (나머지는 044와 같다)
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
    IF NEW.role IS DISTINCT FROM 'member' OR NEW.membership_start IS NOT NULL OR NEW.membership_end IS NOT NULL THEN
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
     OR NEW.title_score_tier IS DISTINCT FROM OLD.title_score_tier THEN
    RAISE EXCEPTION '권한, 회원권, 칭호는 직접 바꿀 수 없습니다.' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;

DROP TABLE IF EXISTS public.purchase_history;
DROP TABLE IF EXISTS public.purchase_intents;
DROP TABLE IF EXISTS public.cart_items;
DROP TABLE IF EXISTS public.product_images;
DROP TABLE IF EXISTS public.products;
DROP TABLE IF EXISTS public.categories;

ALTER TABLE public.profiles DROP COLUMN IF EXISTS seller_status;

DROP POLICY IF EXISTS "product-images: 공개 읽기" ON storage.objects;
DROP POLICY IF EXISTS "product-images: 로그인 사용자 업로드" ON storage.objects;

COMMIT;

NOTIFY pgrst, 'reload schema';
