import { notFound, redirect } from "next/navigation";
import { AuthorLine } from "@/components/community/AuthorLine";
import { Comments } from "@/components/community/Comments";
import { DeleteStoryButton } from "@/components/community/DeleteStoryButton";
import { LikeButton } from "@/components/community/LikeButton";
import { PhotoSlider } from "@/components/community/PhotoSlider";
import { loadComments, loadStory } from "@/lib/community/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export default async function PhotoDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect(`/login?next=/feed/posts/${id}`);
  const admin = createAdminClient();
  const story = await loadStory(admin, "photo", id);
  if (!story) notFound();
  const [comments, { data: like }] = await Promise.all([
    loadComments(admin, "photo", id),
    supabase.from("feed_likes").select("id").eq("post_id", id).eq("user_id", user.id).maybeSingle(),
  ]);

  return (
    <article className="mx-auto flex max-w-[800px] flex-col gap-4 pb-6 md:py-9">
      <div className="flex items-center justify-between gap-3">
        <AuthorLine author={story.author} day={story.day} />
        {user.id === story.author.id && <DeleteStoryButton kind="photo" id={id} after="/board" />}
      </div>
      <PhotoSlider photos={story.photos} alt={story.title || `${story.author.name}님의 사진`} />
      {story.title && <p className="whitespace-pre-wrap break-words text-[15px] leading-[1.7] text-[var(--chalk)]">{story.title}</p>}
      <p className="text-[13px] text-[var(--chalk-muted)]">
        <LikeButton postId={id} count={story.likes} liked={!!like} /> · 댓글 {comments.length}
      </p>
      <Comments plain target="photo" id={id} comments={comments} viewerId={user.id} loginNext={`/feed/posts/${id}`} />
    </article>
  );
}
