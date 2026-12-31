import { formatDayAgo, getTodayISOKST, shortMonthDay } from "@/lib/date";
import { getMemberBadges, type Admin } from "@/lib/gamification/server";
import type { MemberBadge } from "@/lib/gamification/types";
import { splitMedia, type ClimbCard, type FeedMedia } from "./media";

const PAGE = 15;
/** 주소의 ?n= 값. "더 보기"를 누를 때마다 늘어난다. */
export const pageSize = (n?: string) => Math.min(300, Math.max(PAGE, Math.trunc(Number(n)) || PAGE));
export const nextSize = (size: number) => size + PAGE;

function must<T>({ data, error }: { data: T | null; error: { message: string } | null }): T {
  if (error) throw new Error(error.message);
  return data as T;
}
const one = <T,>(v: T | T[] | null): T | null => (Array.isArray(v) ? v[0] ?? null : v);
const none = Promise.resolve({ data: [], error: null });

// ── 소식 ──────────────────────────────────────────────

export type NewsType = "all" | "center" | "climbing" | "event";
export type NewsRow = { id: string; href: string; title: string; meta: string };
type EventDates = { status: string; start_date: string; end_date: string };

/** 끝난 이벤트도 DB에는 active로 남아 있을 수 있어 날짜로 판단한다. */
export function eventState(e: EventDates): "진행 중" | "시작 전" | "종료" | "준비 중" {
  const today = getTodayISOKST();
  if (e.status !== "active" && e.status !== "ended") return "준비 중";
  if (e.status === "ended" || e.end_date < today) return "종료";
  return e.start_date > today ? "시작 전" : "진행 중";
}

export async function loadNews(admin: Admin, type: NewsType, size: number): Promise<{ rows: NewsRow[]; more: boolean }> {
  let notices = admin.from("notices").select("id, title, notice_type, created_at").order("created_at", { ascending: false }).limit(size + 1);
  if (type === "center") notices = notices.eq("notice_type", "센터공지");
  if (type === "climbing") notices = notices.eq("notice_type", "등반공지");
  const [n, e] = await Promise.all([
    type === "event" ? none : notices,
    type === "all" || type === "event"
      ? admin.from("events").select("id, title, status, start_date, end_date, created_at").in("status", ["active", "ended"]).order("created_at", { ascending: false }).limit(size + 1)
      : none,
  ]);
  const rows = [
    ...must(n).map((r) => ({ id: r.id, href: `/notice/${r.id}`, title: r.title, meta: `${r.notice_type ?? "센터공지"} · ${shortMonthDay(r.created_at)}`, at: r.created_at })),
    ...must(e).map((r) => ({ id: r.id, href: `/events/${r.id}`, title: r.title, meta: `이벤트 · ${eventState(r)}`, at: r.created_at })),
  ].sort((a, b) => b.at.localeCompare(a.at));
  return { rows: rows.slice(0, size), more: rows.length > size };
}

// ── 이야기 ────────────────────────────────────────────

export type StoryType = "all" | "text" | "photo";
export type Author = { id: string; name: string; climberType: MemberBadge["climberType"]; look: MemberBadge["look"]; title: string | null };
export type Story = {
  id: string;
  kind: "text" | "photo";
  href: string;
  /** 자유글 제목, 사진 글이면 캡션 */
  title: string;
  body: string;
  photos: FeedMedia[];
  climb: ClimbCard | null;
  day: string;
  author: Author;
  likes: number;
  comments: number;
};

type Named = { id: string; name: string };
type RawStory = {
  id: string; created_at: string; media: unknown; author: Named | Named[] | null;
  title?: string; body?: string; caption?: string; likes?: { count: number }[]; comments: { count: number }[];
};

const TEXT = "id, title, body, media, created_at, author:profiles(id, name), comments:free_board_comments(count)";
const PHOTO = "id, caption, media, created_at, author:profiles(id, name), likes:feed_likes(count), comments:feed_comments(count)";

const toAuthor = (raw: Named | Named[] | null, badges: Record<string, MemberBadge>): Author => {
  const a = one(raw);
  const badge = a ? badges[a.id] : undefined;
  return { id: a?.id ?? "", name: a?.name ?? "-", climberType: badge?.climberType ?? null, look: badge?.look ?? {}, title: badge?.title ?? null };
};

function toStory(kind: Story["kind"], r: RawStory, badges: Record<string, MemberBadge>): Story {
  return {
    id: r.id,
    kind,
    href: kind === "text" ? `/board/${r.id}` : `/feed/posts/${r.id}`,
    title: (kind === "text" ? r.title : r.caption)?.trim() ?? "",
    body: r.body?.trim() ?? "",
    ...splitMedia(r.media),
    day: formatDayAgo(r.created_at),
    author: toAuthor(r.author, badges),
    likes: r.likes?.[0]?.count ?? 0,
    comments: r.comments?.[0]?.count ?? 0,
  };
}

const authorIds = (rows: { author: Named | Named[] | null }[]) =>
  [...new Set(rows.flatMap((r) => one(r.author)?.id ?? []))];

/** 자유글과 사진을 합친 목록. 사진은 회원에게만 보여준다. */
export async function loadStories(admin: Admin, type: StoryType, size: number, loggedIn: boolean): Promise<{ stories: Story[]; more: boolean }> {
  const [t, p] = await Promise.all([
    type === "photo" ? none : admin.from("free_board_posts").select(TEXT).order("created_at", { ascending: false }).limit(size + 1),
    type === "text" || !loggedIn ? none : admin.from("feed_posts").select(PHOTO).order("created_at", { ascending: false }).limit(size + 1),
  ]);
  const rows = [
    ...(must(t) as unknown as RawStory[]).map((r) => ({ kind: "text" as const, r })),
    ...(must(p) as unknown as RawStory[]).map((r) => ({ kind: "photo" as const, r })),
  ].sort((a, b) => b.r.created_at.localeCompare(a.r.created_at));
  const shown = rows.slice(0, size);
  const badges = await getMemberBadges(admin, authorIds(shown.map((s) => s.r)));
  return { stories: shown.map((s) => toStory(s.kind, s.r, badges)), more: rows.length > size };
}

export async function loadStory(admin: Admin, kind: Story["kind"], id: string): Promise<Story | null> {
  const { data } = kind === "text"
    ? await admin.from("free_board_posts").select(TEXT).eq("id", id).maybeSingle()
    : await admin.from("feed_posts").select(PHOTO).eq("id", id).maybeSingle();
  if (!data) return null;
  const row = data as unknown as RawStory;
  return toStory(kind, row, await getMemberBadges(admin, authorIds([row])));
}

// ── 댓글 ──────────────────────────────────────────────

export type CommentTarget = "notice" | "board" | "photo";
export const COMMENT_TABLES = {
  notice: { table: "notice_comments", key: "notice_id" },
  board: { table: "free_board_comments", key: "post_id" },
  photo: { table: "feed_comments", key: "post_id" },
} as const;

export type CommentView = { id: string; body: string; day: string; author: Author };

export async function loadComments(admin: Admin, target: CommentTarget, id: string): Promise<CommentView[]> {
  const { table, key } = COMMENT_TABLES[target];
  const rows = must(await admin.from(table).select("id, body, created_at, author:profiles(id, name)").eq(key, id).order("created_at")) as unknown as
    { id: string; body: string; created_at: string; author: Named | Named[] | null }[];
  const badges = await getMemberBadges(admin, authorIds(rows));
  return rows.map((r) => ({ id: r.id, body: r.body, day: formatDayAgo(r.created_at), author: toAuthor(r.author, badges) }));
}
