import Link from "next/link";
import { CommunityTabs, MoreLink, TypeChips } from "@/components/community/CommunityTabs";
import { StoryCard } from "@/components/community/StoryCard";
import { button, EmptyNote } from "@/components/ui/kit";
import { loadStories, nextSize, pageSize, type StoryType } from "@/lib/community/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

const TYPES: { key: StoryType; label: string }[] = [
  { key: "all", label: "전체" }, { key: "text", label: "자유글" }, { key: "photo", label: "사진" },
];

export default async function StoriesPage({ searchParams }: { searchParams: Promise<{ type?: string; n?: string }> }) {
  const query = await searchParams;
  const type = TYPES.find((t) => t.key === query.type)?.key ?? "all";
  const size = pageSize(query.n);
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { stories, more } = await loadStories(createAdminClient(), type, size, !!user);
  const write = `/board/new${type === "photo" ? "?type=photo" : ""}`;

  return (
    <div className="mx-auto max-w-[1080px] pb-6 md:py-9">
      <CommunityTabs current="stories" />
      <div className="mt-4 flex items-start justify-between gap-4 md:mt-5">
        <TypeChips base="/board" items={TYPES} value={type} />
        <Link href={write} className={`${button.primary} hidden! w-[140px]! shrink-0 md:flex!`}>글쓰기</Link>
      </div>
      {!user && type !== "text" && (
        <p className="mt-3 text-[13px] text-[var(--chalk-muted)]">
          사진은 <Link href="/login?next=/board" className="font-semibold text-[var(--primary)]">로그인</Link>하면 볼 수 있어요.
        </p>
      )}
      <div className="mt-3 grid gap-4 md:mt-5 md:grid-cols-2 md:gap-5 lg:grid-cols-3">
        {stories.map((s) => <StoryCard key={`${s.kind}${s.id}`} story={s} />)}
      </div>
      {stories.length === 0 && (user || type === "text") && <EmptyNote>아직 올라온 글이 없어요</EmptyNote>}
      {more && <div className="mt-2 md:mt-4"><MoreLink base="/board" type={type} next={nextSize(size)} /></div>}
      <Link href={write} className={`${button.primary} sticky bottom-[calc(84px+var(--safe-area-bottom))] z-10 mt-4 md:hidden!`}>글쓰기</Link>
    </div>
  );
}
