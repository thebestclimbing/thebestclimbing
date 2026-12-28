import Link from "next/link";
import { redirect } from "next/navigation";
import { StampIcon } from "@/components/gamification/StampBadge";
import { button, card, EmptyNote, Tag } from "@/components/ui/kit";
import { requireAdmin } from "@/lib/require-admin";
import { createClient } from "@/lib/supabase/server";
import { WALL_TYPE_LABELS } from "@/types/database";
import { AdminFrame } from "../AdminFrame";
import RouteArchiveButton from "./RouteArchiveButton";
import RouteDeleteButton from "./RouteDeleteButton";

export default async function AdminRoutesPage() {
  if (!(await requireAdmin())) redirect("/login?next=/admin/routes");
  const supabase = await createClient();
  const { data: routes, error } = await supabase
    .from("routes")
    .select("id, wall_type, grade_value, grade_detail, name, hold_count, rank_point, stamp_key, archived_at")
    .order("name");
  if (error) throw error;

  return (
    <AdminFrame current="routes">
      <div className="mb-4 flex items-center justify-between gap-4">
        <h1 className="font-display text-[28px] text-[var(--chalk)]">코스 {routes.length}개</h1>
        <Link href="/admin/routes/new" className={`${button.primary} w-auto! px-6`}>코스 등록</Link>
      </div>
      {routes.length === 0 ? <EmptyNote>등록된 코스가 없어요</EmptyNote> : (
        <ul className={`${card} divide-y divide-[#e3e9e5] px-[18px] py-2 md:px-[22px]`}>
          {routes.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center gap-3 py-3">
              <StampIcon name={r.name} stampKey={r.stamp_key} />
              <div className="min-w-0 flex-1 basis-40">
                <p className="flex items-center gap-2 text-[15px] font-semibold text-[var(--chalk)]"><span className="truncate">{r.name}</span>{r.archived_at && <Tag muted>보관됨</Tag>}</p>
                <p className="text-[13px] text-[var(--chalk-muted)]">
                  {WALL_TYPE_LABELS[r.wall_type as keyof typeof WALL_TYPE_LABELS] ?? r.wall_type} · {r.grade_value}{r.grade_detail} · {r.hold_count}홀드{r.rank_point != null && ` · ${r.rank_point}점`}
                </p>
              </div>
              <div className="flex flex-wrap items-start gap-2">
                <Link href={`/admin/routes/${r.id}/edit`} className="inline-flex rounded-lg border border-[var(--border)] bg-white px-2.5 py-1.5 text-xs font-medium text-[var(--chalk)] hover:bg-[var(--primary-muted)]">수정</Link>
                <RouteArchiveButton routeId={r.id} routeName={r.name} archived={!!r.archived_at} />
                <RouteDeleteButton routeId={r.id} routeName={r.name} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </AdminFrame>
  );
}
