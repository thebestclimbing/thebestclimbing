import { redirect } from "next/navigation";
import { loadClimbLogs } from "@/lib/climb-logs";
import { countsAsStamp } from "@/lib/gamification/evaluate";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import StoryForm from "./StoryForm";

export default async function StoryNewPage({ searchParams }: { searchParams: Promise<{ type?: string }> }) {
  const { type } = await searchParams;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/board/new");
  const logs = await loadClimbLogs(createAdminClient(), "indoor", user.id);
  const climbs = logs
    .filter((l) => countsAsStamp(l.status))
    .slice(0, 10)
    .map((l) => ({ id: l.id, name: l.name, stampKey: l.stampKey, date: l.loggedAt.slice(0, 10) }));
  return <StoryForm initialKind={type === "photo" || type === "climb" ? type : "text"} climbs={climbs} />;
}
