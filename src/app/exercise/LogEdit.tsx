import { notFound, redirect } from "next/navigation";
import { loadClimbLog, logPath, outdoorRouteName } from "@/lib/climb-logs";
import { getTodayISOKST } from "@/lib/date";
import { fetchAll, loadRoutes } from "@/lib/gamification/server";
import type { LogKind } from "@/lib/gamification/types";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import LogEditForm from "./LogEditForm";

export default async function LogEdit({ kind, id }: { kind: LogKind; id: string }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect(`/login?next=${logPath(kind, id)}/edit`);
  const admin = createAdminClient();
  const log = await loadClimbLog(admin, kind, id, user.id);
  if (!log || log.profileId !== user.id) notFound();

  type OutdoorRow = { id: string; outdoor_location: string; hold_color: string; clip_count: number };
  // 보관된 코스라도 이 기록이 쓰던 코스는 고를 수 있어야 한다
  const routes = kind === "indoor"
    ? (await loadRoutes(admin)).filter((r) => !r.archived_at || r.id === log.routeId).map((r) => ({ id: r.id, name: r.name, total: r.hold_count }))
    : (await fetchAll<OutdoorRow>((a, b) => admin.from("outdoor_routes").select("id, outdoor_location, hold_color, clip_count").order("id").range(a, b)))
        .map((r) => ({ id: r.id, name: outdoorRouteName(r), total: r.clip_count }));
  routes.sort((a, b) => a.name.localeCompare(b.name, "ko"));

  return <LogEditForm kind={kind} log={log} routes={routes} today={getTodayISOKST()} />;
}
