"use server";

import { loadClimbLog } from "@/lib/climb-logs";
import { countsAsStamp } from "@/lib/gamification/evaluate";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { deletePhotos } from "./cloudinary";
import { MAX_PHOTOS, splitMedia, type ClimbCard, type FeedMedia } from "./media";
import { COMMENT_TABLES, type CommentTarget } from "./server";

type Result = { ok: true } | { ok: false; error: string };
const fail = (error: string) => ({ ok: false as const, error });
const LOGIN = "로그인이 필요해요.";
const PHOTO_HOST = `https://res.cloudinary.com/${process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME}/`;

/** 쓰기는 회원 권한 그대로 실행해서 DB 정책(본인 글만)이 적용되게 한다. */
async function session() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  return { supabase, userId: user?.id ?? null };
}

export async function addComment(target: CommentTarget, id: string, body: string): Promise<Result> {
  const text = String(body ?? "").trim();
  if (!text) return fail("댓글을 입력해 주세요.");
  if (text.length > 1000) return fail("댓글은 1,000자까지 쓸 수 있어요.");
  const to = COMMENT_TABLES[target];
  if (!to) return fail("잘못된 요청이에요.");
  const { supabase, userId } = await session();
  if (!userId) return fail(LOGIN);
  const { error } = await supabase.from(to.table).insert({ [to.key]: id, author_id: userId, body: text });
  return error ? fail("댓글을 남기지 못했어요. 잠시 후 다시 해주세요.") : { ok: true };
}

export async function deleteComment(target: CommentTarget, commentId: string): Promise<Result> {
  const to = COMMENT_TABLES[target];
  if (!to) return fail("잘못된 요청이에요.");
  const { supabase, userId } = await session();
  if (!userId) return fail(LOGIN);
  const { data, error } = await supabase.from(to.table).delete().eq("id", commentId).eq("author_id", userId).select("id");
  return error || !data?.length ? fail("댓글을 지우지 못했어요.") : { ok: true };
}

export type NewStory = { kind: "text" | "photo"; title: string; body: string; photos: FeedMedia[]; climbLogId: string | null };

export async function createStory(input: NewStory): Promise<{ ok: true; href: string } | { ok: false; error: string }> {
  const { supabase, userId } = await session();
  if (!userId) return fail(LOGIN);
  const title = String(input.title ?? "").trim();
  const body = String(input.body ?? "").trim();
  if (body.length > 5000) return fail("내용은 5,000자까지 쓸 수 있어요.");

  const given = Array.isArray(input.photos) ? input.photos : [];
  if (given.length > MAX_PHOTOS) return fail(`사진은 ${MAX_PHOTOS}장까지 올릴 수 있어요.`);
  if (given.some((p) => !String(p?.url).startsWith(PHOTO_HOST) || typeof p.public_id !== "string")) return fail("사진을 다시 올려 주세요.");
  const photos: FeedMedia[] = given.map((p) => ({ url: p.url, type: "image", thumbnail_url: p.url, public_id: p.public_id }));
  const FAILED = "글을 올리지 못했어요. 잠시 후 다시 해주세요.";

  if (input.kind === "photo") {
    if (photos.length === 0) return fail("사진을 추가해 주세요.");
    const { data, error } = await supabase.from("feed_posts").insert({ author_id: userId, caption: body, media: photos }).select("id").single();
    return error ? fail(FAILED) : { ok: true, href: `/feed/posts/${data.id}` };
  }

  if (!title) return fail("제목을 입력해 주세요.");
  if (title.length > 100) return fail("제목은 100자까지 쓸 수 있어요.");
  const media: (FeedMedia | ClimbCard)[] = photos;
  if (input.climbLogId) {
    const log = await loadClimbLog(createAdminClient(), "indoor", input.climbLogId, userId);
    if (!log || log.profileId !== userId || !countsAsStamp(log.status)) return fail("완등 기록을 다시 골라 주세요.");
    media.push({ type: "climb", log_id: log.id, name: log.name, stamp_key: log.stampKey, date: log.loggedAt.slice(0, 10) });
  }
  const { data, error } = await supabase.from("free_board_posts").insert({ author_id: userId, title, body, media }).select("id").single();
  return error ? fail(FAILED) : { ok: true, href: `/board/${data.id}` };
}

/** 본인 글 삭제. 자유글은 관리자도 지울 수 있다. */
export async function deleteStory(kind: "text" | "photo", id: string): Promise<Result> {
  const { userId } = await session();
  if (!userId) return fail(LOGIN);
  const admin = createAdminClient();
  const table = kind === "photo" ? "feed_posts" : "free_board_posts";
  const { data: post } = await admin.from(table).select("author_id, media").eq("id", id).maybeSingle();
  if (!post) return fail("이미 지워진 글이에요.");
  if (post.author_id !== userId) {
    const { data: me } = kind === "text" ? await admin.from("profiles").select("role").eq("id", userId).single() : { data: null };
    if (me?.role !== "admin") return fail("내가 쓴 글만 지울 수 있어요.");
  }
  const { error } = await admin.from(table).delete().eq("id", id);
  if (error) return fail("글을 지우지 못했어요. 잠시 후 다시 해주세요.");
  await deletePhotos(splitMedia(post.media).photos.flatMap((p) => p.public_id || []));
  return { ok: true };
}
