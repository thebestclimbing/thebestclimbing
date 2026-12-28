import { createClient } from "@/lib/supabase/server";

/** 관리자면 회원 ID, 아니면 null. 서버 액션은 화면을 거치지 않고도 호출될 수 있어 매번 확인해야 한다. */
export async function requireAdmin(): Promise<string | null> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  const { data } = await supabase.from("profiles").select("role").eq("id", user.id).single();
  return data?.role === "admin" ? user.id : null;
}
