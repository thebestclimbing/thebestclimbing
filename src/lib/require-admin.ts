import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

/** 관리자면 회원 ID, 아니면 null. 서버 액션은 화면을 거치지 않고도 호출될 수 있어 매번 확인해야 한다. */
export async function requireAdmin(): Promise<string | null> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  const { data } = await supabase.from("profiles").select("role").eq("id", user.id).single();
  return data?.role === "admin" ? user.id : null;
}

/** 관리자 화면용. 로그인하지 않았으면 로그인으로, 관리자가 아니면 홈으로 보낸다. */
export async function requireAdminPage(path: string): Promise<string> {
  const id = await requireAdmin();
  if (id) return id;
  const { data: { user } } = await (await createClient()).auth.getUser();
  redirect(user ? "/" : `/login?next=${path}`);
}
