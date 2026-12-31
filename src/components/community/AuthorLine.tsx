import Link from "next/link";
import { MemberFace } from "@/components/gamification/MemberMark";
import type { Author } from "@/lib/community/server";

export function AuthorLine({ author, day, link = true }: { author: Author; day: string; link?: boolean }) {
  const content = (
    <>
      <MemberFace type={author.climberType} look={author.look} name={author.name} size={44} />
      <span className="min-w-0">
        <span className="block truncate text-[15px] font-semibold text-[var(--chalk)]">{author.name}</span>
        <span className="mt-0.5 block text-[13px] text-[var(--chalk-muted)]">{author.title ? `${author.title} · ${day}` : day}</span>
      </span>
    </>
  );
  const layout = "flex min-w-0 items-center gap-3";
  return link && author.id
    ? <Link href={`/statistics/members/${author.id}`} className={layout}>{content}</Link>
    : <span className={layout}>{content}</span>;
}
