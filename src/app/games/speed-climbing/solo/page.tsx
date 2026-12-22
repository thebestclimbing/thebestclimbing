import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import KioskClient from "../KioskClient";
import "../../../../../public/games/speed-climbing/index.css";

export default async function SpeedClimbingSoloPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(`/login?next=${encodeURIComponent("/games/speed-climbing/solo")}`);
  }

  const { data: profile } = await supabase.from("profiles").select("name").eq("id", user.id).single();

  return <KioskClient solo={{ profileId: user.id, name: profile?.name ?? "회원" }} />;
}
