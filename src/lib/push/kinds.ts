/** 알림 종류와 기기 정보 검사. DB와 브라우저를 모르는 순수 함수만 둔다. */

export const PUSH_KINDS = ["review", "title", "membership", "news", "request"] as const;
export type PushKind = (typeof PUSH_KINDS)[number];

/** 관리자가 센터 전체에서 끌 수 있는 자동 알림 */
export const AUTO_KINDS = ["review", "title", "membership", "request"] as const satisfies readonly PushKind[];
export type AutoKind = (typeof AUTO_KINDS)[number];

export const PUSH_KIND_LABELS: Record<PushKind, { label: string; note: string }> = {
  review: { label: "완등 인증 결과", note: "인증되거나 반려되면 알려드려요" },
  title: { label: "새 칭호", note: "출석이나 새 챌린지로 칭호를 받으면 알려드려요" },
  membership: { label: "회원권 만료", note: "끝나기 일주일 전과 하루 전에 알려드려요" },
  news: { label: "센터 소식", note: "공지와 센터에서 보내는 알림이에요" },
  request: { label: "완등 인증 요청", note: "회원이 인증을 요청하면 알려드려요 (관리자)" },
};

export type PushMessage = { title: string; body: string; url: string; tag?: string };
export type DeviceKey = { endpoint: string; p256dh: string; auth: string };

/** 서버가 이 주소로 요청을 보내므로, 브라우저 회사의 알림 서버만 허용한다. */
const PUSH_HOSTS = ["fcm.googleapis.com", "push.services.mozilla.com", "push.apple.com", "notify.windows.com"];

export function parseDevice(input: unknown): DeviceKey | null {
  const raw = (input ?? {}) as { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown } };
  const { endpoint } = raw;
  const { p256dh, auth } = raw.keys ?? {};
  if (typeof endpoint !== "string" || endpoint.length > 1000 || typeof p256dh !== "string" || typeof auth !== "string") return null;
  // 공개키 65바이트, 비밀값 16바이트 (base64url)
  if (!/^[\w-]{87}=?$/.test(p256dh) || !/^[\w-]{22}(==)?$/.test(auth)) return null;
  let url: URL;
  try {
    url = new URL(endpoint);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" || url.port || url.username) return null;
  if (!PUSH_HOSTS.some((h) => url.hostname === h || url.hostname.endsWith(`.${h}`))) return null;
  return { endpoint, p256dh, auth };
}

export const cleanKinds = (input: unknown): PushKind[] => PUSH_KINDS.filter((k) => Array.isArray(input) && input.includes(k));

const cut = (text: string, max: number) => (text.length > max ? `${text.slice(0, max - 1)}…` : text);

/** 알림 서버의 크기 제한(4KB)을 넘지 않게 줄인다. */
export const payloadOf = (m: PushMessage): string => JSON.stringify({ ...m, title: cut(m.title, 60), body: cut(m.body, 200) });
