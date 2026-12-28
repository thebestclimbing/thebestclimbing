import { redirect } from "next/navigation";
import { formatPhone } from "@/lib/format";
import { visibleEmail } from "@/lib/member-auth";
import { createClient } from "@/lib/supabase/server";
import { InfoForm } from "./InfoForm";

export default async function InfoPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/member/info");
  const { data, error } = await supabase.from("profiles").select("name, phone, email").eq("id", user.id).single();
  if (error) throw error;
  return (
    <div className="mx-auto max-w-[640px] pb-6 md:py-9">
      <h1 className="mb-5 hidden font-display text-[30px] text-[var(--chalk)] md:block">내 정보</h1>
      <InfoForm initial={{ name: data.name, phone: data.phone ? formatPhone(data.phone) : "", email: visibleEmail(data.email) }} />
    </div>
  );
}
