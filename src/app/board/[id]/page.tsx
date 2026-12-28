import { notFound } from "next/navigation";
import { AuthorLine } from "@/components/community/AuthorLine";
import { AttachedClimb } from "@/components/community/ClimbCardView";
import { Comments } from "@/components/community/Comments";
import { DeleteStoryButton } from "@/components/community/DeleteStoryButton";
import { PhotoSlider } from "@/components/community/PhotoSlider";
import { card } from "@/components/ui/kit";
import { loadComments, loadStory } from "@/lib/community/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export default async function BoardDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const admin = createAdminClient();
  const supabase = await createClient();
  const [story, { data: { user } }] = await Promise.all([loadStory(admin, "text", id), supabase.auth.getUser()]);
  if (!story) notFound();
  const comments = user ? await loadComments(admin, "board", id) : null;

  return (
    <article className="mx-auto flex max-w-[800px] flex-col gap-4 pb-6 md:gap-5 md:py-9">
      <h1 className="break-keep font-display text-[25px] leading-[1.3] text-[var(--chalk)] md:text-[36px]">{story.title}</h1>
      <div className="flex items-center justify-between gap-3">
        <AuthorLine author={story.author} day={story.day} />
        {user?.id === story.author.id && <DeleteStoryButton kind="text" id={id} after="/board" />}
      </div>
      {story.body && <p className="whitespace-pre-wrap break-words text-[15px] leading-[1.7] text-[var(--chalk)]">{story.body}</p>}
      <PhotoSlider photos={story.photos} alt={story.title} />
      {story.climb && <div className={`${card} p-[18px]`}><AttachedClimb climb={story.climb} /></div>}
      <Comments target="board" id={id} comments={comments} viewerId={user?.id ?? null} loginNext={`/board/${id}`} />
    </article>
  );
}
