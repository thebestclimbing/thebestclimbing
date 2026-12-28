import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { VehicleForm } from "./VehicleForm";

export default async function VehiclePage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/member/vehicle");
  const { data, error } = await supabase.from("member_vehicles").select("model, seat_count, memo").eq("profile_id", user.id).maybeSingle();
  if (error) throw error;
  return (
    <div className="mx-auto max-w-[640px] pb-6 md:py-9">
      <h1 className="mb-5 hidden font-display text-[30px] text-[var(--chalk)] md:block">내 차량 정보</h1>
      <VehicleForm profileId={user.id} initial={data} />
    </div>
  );
}
