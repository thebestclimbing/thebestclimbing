import Link from "next/link";
import { StampIcon } from "@/components/gamification/StampBadge";
import { button, card, EmptyNote, smallButton, Tag } from "@/components/ui/kit";
import { requireAdminPage } from "@/lib/require-admin";
import { seasonPoints } from "@/lib/gamification/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { WALL_TYPE_LABELS } from "@/types/database";
import { AdminFrame, AdminTitle } from "../AdminFrame";
import { DeleteButton } from "../DeleteButton";
import RouteArchiveButton from "./RouteArchiveButton";

export default async function AdminRoutesPage() {
  await requireAdminPage("/admin/routes");
  const supabase = await createClient();
  const { data: routes, error } = await supabase
    .from("routes")
    .select("id, wall_type, grade_value, grade_detail, name, hold_count, stamp_key, archived_at")
    .order("name");
  if (error) throw error;
  // 진행 중인 시즌의 점수
  const points = await seasonPoints(createAdminClient(), "indoor");

  return (
    <AdminFrame current="routes">
      <AdminTitle action={<Link href="/admin/routes/new" className={`${button.primary} w-auto! px-6`}>코스 등록</Link>}>코스 {routes.length}개</AdminTitle>
      {routes.length === 0 ? <EmptyNote>등록된 코스가 없어요</EmptyNote> : (
        <ul className={`${card} divide-y divide-[#e3e9e5] px-[18px] py-2 md:px-[22px]`}>
          {routes.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center gap-3 py-3">
              <StampIcon name={r.name} stampKey={r.stamp_key} />
              <div className="min-w-0 flex-1 basis-40">
                <p className="flex items-center gap-2 text-[15px] font-semibold text-[var(--chalk)]"><span className="truncate">{r.name}</span>{r.archived_at && <Tag muted>보관됨</Tag>}</p>
                <p className="text-[13px] text-[var(--chalk-muted)]">
                  {WALL_TYPE_LABELS[r.wall_type as keyof typeof WALL_TYPE_LABELS] ?? r.wall_type} · {r.grade_value}{r.grade_detail} · {r.hold_count}홀드{points.has(r.id) && ` · ${points.get(r.id)}점`}
                </p>
              </div>
              <div className="flex flex-wrap items-start gap-2">
                <Link href={`/admin/routes/${r.id}/edit`} className={smallButton.soft}>수정</Link>
                <RouteArchiveButton routeId={r.id} routeName={r.name} archived={!!r.archived_at} />
                <DeleteButton table="routes" id={r.id} confirmText={`"${r.name}" 코스를 삭제할까요?`} blockedText="운동일지 기록이 있어 삭제할 수 없습니다. 대신 보관해 주세요." />
              </div>
            </li>
          ))}
        </ul>
      )}
    </AdminFrame>
  );
}
