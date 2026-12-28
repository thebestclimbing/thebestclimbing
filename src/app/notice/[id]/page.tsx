import { notFound } from "next/navigation";
import { AttendButton } from "@/components/community/AttendButton";
import { Comments } from "@/components/community/Comments";
import { card } from "@/components/ui/kit";
import { ATTEND, parseNoticeInfo } from "@/lib/community/notice-info";
import { loadComments } from "@/lib/community/server";
import { formatMonthDay, toISODateKST } from "@/lib/date";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { DispatchDisplay, type Dispatch } from "./DispatchDisplay";

type OneOrMany<T> = T | T[] | null;
const one = <T,>(v: OneOrMany<T>): T | null => (Array.isArray(v) ? v[0] ?? null : v);

async function loadDispatches(supabase: Awaited<ReturnType<typeof createClient>>, noticeId: string): Promise<Dispatch[]> {
  const { data } = await supabase
    .from("notice_dispatches")
    .select("id, vehicle:member_vehicles(model, owner:profiles(name)), passengers:dispatch_passengers(profile:profiles(name))")
    .eq("notice_id", noticeId);
  type Row = {
    vehicle: OneOrMany<{ model: string; owner: OneOrMany<{ name: string }> }>;
    passengers: { profile: OneOrMany<{ name: string }> }[] | null;
  };
  return ((data ?? []) as unknown as Row[]).map((d) => {
    const vehicle = one(d.vehicle);
    return {
      vehicleModel: vehicle?.model ?? "",
      ownerName: one(vehicle?.owner ?? null)?.name ?? "",
      passengerNames: (d.passengers ?? []).flatMap((p) => one(p.profile)?.name || []),
    };
  });
}

export default async function NoticeDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: notice } = await supabase.from("notices").select("id, title, body, notice_type, created_at").eq("id", id).maybeSingle();
  if (!notice) notFound();

  const climbing = notice.notice_type === "등반공지";
  const [{ data: { user } }, comments, dispatches] = await Promise.all([
    supabase.auth.getUser(),
    loadComments(createAdminClient(), "notice", id),
    climbing ? loadDispatches(supabase, id) : [],
  ]);
  const { info, rest } = climbing ? parseNoticeInfo(notice.body ?? "") : { info: [], rest: (notice.body ?? "").trim() };

  return (
    <article className="mx-auto flex max-w-[800px] flex-col gap-4 pb-6 md:gap-5 md:py-9">
      <header>
        <p className="text-[13px] text-[var(--chalk-muted)]">{notice.notice_type ?? "센터공지"} · {formatMonthDay(toISODateKST(notice.created_at))}</p>
        <h1 className="mt-3 break-keep font-display text-[25px] leading-[1.3] text-[var(--chalk)] md:mt-4 md:text-[36px]">{notice.title}</h1>
      </header>
      {info.length > 0 && (
        <dl className={`${card} px-[18px] py-2 md:grid md:grid-cols-3 md:gap-4 md:p-[22px]`}>
          {info.map((i) => (
            <div key={i.label} className="flex min-h-[46px] items-center justify-between gap-4 border-[#e3e9e5] py-2.5 text-[14px] not-last:border-b md:block md:min-h-0 md:border-0! md:py-0">
              <dt className="shrink-0 font-semibold text-[var(--chalk)] md:text-[13px] md:font-normal md:text-[var(--chalk-muted)]">{i.label}</dt>
              <dd className="break-keep text-right font-semibold text-[var(--chalk)] md:mt-2 md:text-left md:text-[17px]">{i.value}</dd>
            </div>
          ))}
        </dl>
      )}
      {rest && <p className="whitespace-pre-wrap break-words text-[15px] leading-[1.7] text-[var(--chalk)]">{rest}</p>}
      {climbing && <AttendButton noticeId={id} loggedIn={!!user} attending={comments.some((c) => c.author.id === user?.id && c.body === ATTEND)} />}
      <DispatchDisplay dispatches={dispatches} />
      <Comments target="notice" id={id} comments={comments} viewerId={user?.id ?? null} loginNext={`/notice/${id}`} />
    </article>
  );
}
