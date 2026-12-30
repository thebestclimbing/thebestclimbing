import { EmptyNote, ListCard, ListRow, Segmented, Tag } from "@/components/ui/kit";
import { cleanKinds, PUSH_KIND_LABELS, type PushKind } from "@/lib/push/kinds";
import { loadDevices, loadDisabledKinds, pushPublicKey } from "@/lib/push/send";
import { requireAdminPage } from "@/lib/require-admin";
import { createAdminClient } from "@/lib/supabase/admin";
import { fetchAll } from "@/lib/supabase/fetch-all";
import { AdminFrame, AdminTitle } from "../AdminFrame";
import { AutoSwitches } from "./AutoSwitches";
import { PushForm } from "./PushForm";

const TABS = [
  { key: "send", label: "보내기" },
  { key: "auto", label: "자동 알림" },
  { key: "members", label: "받는 회원" },
  { key: "history", label: "보낸 기록" },
] as const;
type Tab = (typeof TABS)[number]["key"];

const HISTORY = 100;
type Admin = ReturnType<typeof createAdminClient>;
const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name, "ko");
const time = new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", month: "long", day: "numeric", hour: "numeric", minute: "2-digit" });

async function SendTab({ admin }: { admin: Admin }) {
  const devices = await loadDevices(admin, "all", "news");
  const members = [...new Map(devices.map((d) => [d.profile_id, { id: d.profile_id, name: d.profile.name }])).values()].sort(byName);
  return <PushForm members={members} />;
}

async function MembersTab({ admin }: { admin: Admin }) {
  type Row = { profile_id: string; profile: { name: string; role: string } };
  const [devices, settings] = await Promise.all([
    fetchAll<Row>((a, b) => admin.from("push_subscriptions").select("profile_id, profile:profiles!inner(name, role)").order("id").range(a, b)),
    fetchAll<{ profile_id: string; off_kinds: string[] }>((a, b) => admin.from("push_settings").select("profile_id, off_kinds").order("profile_id").range(a, b)),
  ]);
  const off = new Map(settings.map((s) => [s.profile_id, cleanKinds(s.off_kinds)]));
  const members = new Map<string, { id: string; name: string; admin: boolean; devices: number }>();
  for (const d of devices) {
    const m = members.get(d.profile_id) ?? { id: d.profile_id, name: d.profile.name, admin: d.profile.role === "admin", devices: 0 };
    members.set(d.profile_id, { ...m, devices: m.devices + 1 });
  }
  if (members.size === 0) return <EmptyNote>아직 알림을 켠 회원이 없어요. 회원이 마이 화면에서 직접 켜야 해요.</EmptyNote>;
  return (
    <>
      <p className="mb-3 text-[14px] text-[var(--chalk-muted)]">알림을 켠 회원 {members.size}명</p>
      <ListCard>
        {[...members.values()].sort(byName).map((m) => {
          const kinds = (off.get(m.id) ?? []).filter((k) => k !== "request" || m.admin);
          return (
            <ListRow key={m.id} title={m.name} tags={m.admin && <Tag>관리자</Tag>}
              note={`기기 ${m.devices}대${kinds.length ? ` · 끈 알림: ${kinds.map((k) => PUSH_KIND_LABELS[k].label).join(", ")}` : ""}`} />
          );
        })}
      </ListCard>
    </>
  );
}

async function HistoryTab({ admin }: { admin: Admin }) {
  const { data, error } = await admin.from("push_messages").select("id, kind, title, body, target, sent_count, failed_count, created_at").order("created_at", { ascending: false }).limit(HISTORY);
  if (error) throw error;
  if (data.length === 0) return <EmptyNote>아직 보낸 알림이 없어요</EmptyNote>;
  return (
    <>
      <p className="mb-3 text-[14px] text-[var(--chalk-muted)]">자동 알림까지 최근 {HISTORY}개를 보여줘요</p>
      <ListCard>
        {data.map((m) => (
          <ListRow key={m.id} title={m.title} tags={<Tag muted={m.kind !== "news"}>{PUSH_KIND_LABELS[m.kind as PushKind].label}</Tag>}
            note={<>{m.body && <span className="line-clamp-2">{m.body}</span>}<span className="block">{time.format(new Date(m.created_at))} · {m.target} · {m.sent_count}명에게 보냄{m.failed_count > 0 && <span className="text-[#d63b40]"> · {m.failed_count}명 실패</span>}</span></>} />
        ))}
      </ListCard>
    </>
  );
}

export default async function AdminPushPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  await requireAdminPage("/admin/push");
  const { tab: raw } = await searchParams;
  const tab: Tab = TABS.find((t) => t.key === raw)?.key ?? "send";
  const admin = createAdminClient();

  return (
    <AdminFrame current="push">
      <AdminTitle note="휴대폰으로 가는 알림을 보내고 관리해요">알림 관리</AdminTitle>
      <Segmented label="알림 관리" value={tab} className="mb-4 md:max-w-[520px]" items={TABS.map((t) => ({ ...t, href: `/admin/push?tab=${t.key}` }))} />
      {!pushPublicKey() && <div className="mb-4"><EmptyNote>알림 키가 아직 설정되지 않아 알림이 나가지 않아요</EmptyNote></div>}
      {tab === "send" && <SendTab admin={admin} />}
      {tab === "auto" && <AutoSwitches disabled={await loadDisabledKinds(admin)} />}
      {tab === "members" && <MembersTab admin={admin} />}
      {tab === "history" && <HistoryTab admin={admin} />}
    </AdminFrame>
  );
}
