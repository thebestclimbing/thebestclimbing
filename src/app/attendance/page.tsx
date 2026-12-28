import { getTodayISOKST } from "@/lib/date";
import { createClient } from "@/lib/supabase/server";
import AttendanceClient from "./AttendanceClient";

/**
 * 출석. 센터 태블릿에서는 번호를 누르고,
 * 홈의 "출석하기"(?me=1)로 들어온 로그인 회원은 번호 없이 바로 출석한다.
 */
export default async function AttendancePage({ searchParams }: { searchParams: Promise<{ me?: string }> }) {
  const { me } = await searchParams;
  let self = false;
  if (me) {
    const supabase = await createClient();
    self = !!(await supabase.auth.getUser()).data.user;
  }
  return <AttendanceClient self={self} today={getTodayISOKST()} />;
}
