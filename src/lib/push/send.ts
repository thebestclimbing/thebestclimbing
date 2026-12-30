import { sendNotification, WebPushError } from "web-push";
import type { createAdminClient } from "@/lib/supabase/admin";
import { fetchAll } from "@/lib/supabase/fetch-all";
import { payloadOf, type PushKind, type PushMessage } from "./kinds";

type Admin = ReturnType<typeof createAdminClient>;

const SITE = "https://thebestclimbing.vercel.app";

/** 서버 전용. 키가 없으면(예: 아직 설정하지 않은 환경) 알림 기능 전체를 끈다. */
export const pushPublicKey = (): string | null => (process.env.VAPID_PRIVATE_KEY && process.env.VAPID_PUBLIC_KEY) || null;

/** all: 알림을 켠 전체 회원, admins: 관리자, 배열: 고른 회원 */
export type PushTarget = "all" | "admins" | string[];

/** 관리자가 센터 전체에서 꺼 둔 자동 알림 */
export async function loadDisabledKinds(admin: Admin): Promise<PushKind[]> {
  const { data, error } = await admin.from("push_auto_settings").select("kind").eq("enabled", false);
  if (error) throw new Error(error.message);
  return (data ?? []).map((r) => r.kind as PushKind);
}

/** 이 종류의 알림을 받는 회원의 기기 */
export async function loadDevices(admin: Admin, target: PushTarget, kind: PushKind) {
  type Row = { id: string; profile_id: string; endpoint: string; p256dh: string; auth: string; profile: { role: string; name: string } };
  const [devices, offRows] = await Promise.all([
    fetchAll<Row>((a, b) => admin.from("push_subscriptions").select("id, profile_id, endpoint, p256dh, auth, profile:profiles!inner(role, name)").order("id").range(a, b)),
    fetchAll<{ profile_id: string }>((a, b) => admin.from("push_settings").select("profile_id").contains("off_kinds", [kind]).order("profile_id").range(a, b)),
  ]);
  const off = new Set(offRows.map((r) => r.profile_id));
  return devices.filter((d) => !off.has(d.profile_id) && (target === "all" || (target === "admins" ? d.profile.role === "admin" : target.includes(d.profile_id))));
}

const targetText = (target: PushTarget, names: string[]) =>
  target === "all" ? "전체" : target === "admins" ? "관리자" : names.length > 1 ? `${names[0]} 외 ${names.length - 1}명` : names[0];

/**
 * 알림을 보내고 기록을 남긴 뒤, 실제로 나간 회원 수를 돌려준다.
 * 알림은 부가 기능이라 실패해도 예외를 던지지 않는다. 응답을 늦추지 않게 after() 안에서 부른다.
 */
export async function sendPush(admin: Admin, target: PushTarget, kind: PushKind, message: PushMessage): Promise<number> {
  const publicKey = pushPublicKey();
  if (!publicKey) return 0;
  try {
    const [devices, disabled] = await Promise.all([loadDevices(admin, target, kind), loadDisabledKinds(admin)]);
    if (devices.length === 0 || disabled.includes(kind)) return 0;
    const payload = payloadOf(message);
    const vapidDetails = { subject: SITE, publicKey, privateKey: process.env.VAPID_PRIVATE_KEY! };
    const sent = new Set<string>();
    const gone: string[] = [];
    await Promise.all(devices.map(async (d) => {
      try {
        // 하루가 지나면 뒤늦게 뜨지 않게 버린다
        await sendNotification({ endpoint: d.endpoint, keys: { p256dh: d.p256dh, auth: d.auth } }, payload, { vapidDetails, TTL: 86_400, urgency: "high", timeout: 10_000 });
        sent.add(d.profile_id);
      } catch (e) {
        const status = e instanceof WebPushError ? e.statusCode : null;
        if (status === 404 || status === 410) gone.push(d.id); // 알림을 껐거나 앱을 지운 기기
        else console.error("[push] 발송 실패", status ?? e);
      }
    }));
    const members = new Map(devices.map((d) => [d.profile_id, d.profile.name]));
    const [{ error }] = await Promise.all([
      admin.from("push_messages").insert({
        kind, title: message.title, body: message.body, target: targetText(target, [...members.values()]),
        sent_count: sent.size, failed_count: members.size - sent.size,
      }),
      gone.length > 0 ? admin.from("push_subscriptions").delete().in("id", gone) : null,
    ]);
    if (error) console.error("[push] 알림은 나갔지만 기록하지 못함", error);
    return sent.size;
  } catch (e) {
    console.error("[push] 발송 실패", e);
    return 0;
  }
}
