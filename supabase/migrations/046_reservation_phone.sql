-- 일일체험 예약자 전화번호 (리뉴얼 8-1)
-- 빈 값을 허용하는 컬럼 추가라 기존(main) 예약 화면은 그대로 동작한다.
-- 조회는 기존 "일일예약 관리자" 정책에 따라 관리자만 할 수 있다.
ALTER TABLE public.daily_reservations
  ADD COLUMN guest_phone TEXT CHECK (guest_phone ~ '^0[0-9]{8,10}$');

NOTIFY pgrst, 'reload schema';
