import Link from "next/link";
import { CommunityTabs, MoreLink, TypeChips } from "@/components/community/CommunityTabs";
import { button, card, EmptyNote } from "@/components/ui/kit";
import { sized } from "@/lib/community/media";
import { loadNews, loadStories, nextSize, pageSize, type NewsType } from "@/lib/community/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

const TYPES: { key: NewsType; label: string }[] = [
  { key: "all", label: "전체" }, { key: "center", label: "센터공지" }, { key: "climbing", label: "등반공지" }, { key: "event", label: "이벤트" },
];

export default async function NewsPage({ searchParams }: { searchParams: Promise<{ type?: string; n?: string }> }) {
  const query = await searchParams;
  const type = TYPES.find((t) => t.key === query.type)?.key ?? "all";
  const size = pageSize(query.n);
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const admin = createAdminClient();
  const [{ rows, more }, photo, text] = await Promise.all([
    loadNews(admin, type, size),
    loadStories(admin, "photo", 3, !!user),
    loadStories(admin, "text", 1, !!user),
  ]);
  const photos = photo.stories.filter((s) => s.photos.length > 0);
  const latest = text.stories[0];

  return (
    <div className="mx-auto max-w-[1080px] pb-6 md:py-9">
      <CommunityTabs current="news" />
      <div className="mt-4 md:mt-5 md:grid md:grid-cols-2 md:items-start md:gap-x-[30px]">
        <div className="min-w-0">
          <TypeChips base="/notice" items={TYPES} value={type} />
          <div className="mt-3 md:mt-2">
            {rows.length === 0 ? <EmptyNote>아직 소식이 없어요</EmptyNote> : (
              <ul className={`${card} divide-y divide-[#e3e9e5] px-[18px] py-3 md:px-[22px]`}>
                {rows.map((r) => (
                  <li key={r.id}>
                    <Link href={r.href} className="group block py-3.5">
                      <span className="block truncate text-[15px] font-semibold text-[var(--chalk)] group-hover:text-[var(--primary)]">{r.title}</span>
                      <span className="mt-1 block text-[13px] text-[var(--chalk-muted)]">{r.meta}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
            {more && <div className="mt-2"><MoreLink base="/notice" type={type} next={nextSize(size)} /></div>}
          </div>
        </div>

        <section className={`${card} hidden p-[22px] md:block`}>
          <h2 className="text-[18px] font-semibold text-[var(--chalk)]">이야기 새 글</h2>
          {photos.length > 0 && (
            <ul className="mt-3 grid grid-cols-3 gap-2.5">
              {photos.map((s) => (
                <li key={s.id}>
                  <Link href={s.href} className="relative block aspect-[1.4] overflow-hidden rounded-[18px] bg-[#e9efeb]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={sized(s.photos[0].thumbnail_url || s.photos[0].url, 400, 1.4)} alt={s.title || `${s.author.name}님의 사진`} className="absolute inset-0 h-full w-full object-cover" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {latest && (
            <Link href={latest.href} className="group mt-5 block">
              <span className="block truncate text-[15px] font-semibold text-[var(--chalk)] group-hover:text-[var(--primary)]">{latest.title}</span>
              <span className="mt-1 block text-[13px] text-[var(--chalk-muted)]">자유글 · {latest.day}</span>
            </Link>
          )}
          <Link href="/board/new" className={`${button.primary} mt-5`}>글쓰기</Link>
        </section>
      </div>
    </div>
  );
}
