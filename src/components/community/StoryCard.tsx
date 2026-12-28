import Link from "next/link";
import { card } from "@/components/ui/kit";
import { sized, type FeedMedia } from "@/lib/community/media";
import type { Story } from "@/lib/community/server";
import { AuthorLine } from "./AuthorLine";
import { AttachedClimb } from "./ClimbCardView";

function Cover({ photos, alt, className }: { photos: FeedMedia[]; alt: string; className: string }) {
  if (photos.length === 0) return null;
  return (
    <span className={`relative block overflow-hidden rounded-[20px] bg-[#e9efeb] ${className}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={sized(photos[0].thumbnail_url || photos[0].url, 700, 1.4)} alt={alt} loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
      {photos.length > 1 && <span className="absolute right-2.5 top-2.5 rounded-full bg-black/55 px-2 py-0.5 text-[12px] font-medium text-white">1/{photos.length}</span>}
    </span>
  );
}

/** 휴대폰은 7-4, PC는 P25 모양 */
export function StoryCard({ story: s }: { story: Story }) {
  const photo = s.kind === "photo";
  const counts = `${photo ? `좋아요 ${s.likes} · ` : ""}댓글 ${s.comments}`;
  const alt = s.title || `${s.author.name}님의 사진`;
  const small = "block text-[13px] text-[var(--chalk-muted)]";
  return (
    <Link href={s.href} className={`${card} block p-[18px] transition hover:brightness-[.985] md:p-[22px]`}>
      <span className="flex flex-col gap-3 md:hidden">
        {photo ? (
          <>
            <AuthorLine author={s.author} day={s.day} link={false} />
            <Cover photos={s.photos} alt={alt} className="aspect-[1.43]" />
            {s.title && <span className="line-clamp-2 text-[15px] text-[var(--chalk)]">{s.title}</span>}
            <span className={small}>{counts}</span>
          </>
        ) : (
          <>
            <span className="line-clamp-2 text-[17px] font-semibold text-[var(--chalk)]">{s.title}</span>
            <Cover photos={s.photos} alt={alt} className="aspect-[1.43]" />
            {s.climb && <AttachedClimb climb={s.climb} />}
            <span className={small}>자유글 · {s.author.name} · {s.day}{s.comments > 0 && ` · 댓글 ${s.comments}`}</span>
          </>
        )}
      </span>
      <span className="hidden h-full flex-col md:flex">
        <span className="line-clamp-1 text-[18px] font-semibold text-[var(--chalk)]">{alt}</span>
        <span className={`${small} mt-2`}>{s.author.name} · {s.day}</span>
        <Cover photos={s.photos} alt={alt} className="mt-3 aspect-[1.38]" />
        {s.photos.length === 0 && s.body && <span className="mt-3 line-clamp-6 whitespace-pre-line text-[14px] leading-[1.6] text-[#4b5a52]">{s.body}</span>}
        {s.climb && <span className="mt-3"><AttachedClimb climb={s.climb} /></span>}
        <span className={`${small} mt-auto pt-3`}>{counts}</span>
      </span>
    </Link>
  );
}
