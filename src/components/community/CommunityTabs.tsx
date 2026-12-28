import Link from "next/link";
import { chip, Segmented } from "@/components/ui/kit";

export function CommunityTabs({ current }: { current: "news" | "stories" }) {
  return (
    <Segmented
      label="커뮤니티"
      value={current}
      items={[{ key: "news", label: "소식", href: "/notice" }, { key: "stories", label: "이야기", href: "/board" }]}
    />
  );
}

/** ?type= 으로 목록을 거르는 칩 */
export function TypeChips({ base, items, value }: { base: string; items: { key: string; label: string }[]; value: string }) {
  return (
    <nav aria-label="종류" className="-mx-5 flex gap-2 overflow-x-auto px-5 [scrollbar-width:none] md:mx-0 md:px-0">
      {items.map((i) => (
        <Link key={i.key} href={i.key === "all" ? base : `${base}?type=${i.key}`} replace scroll={false} aria-current={i.key === value ? "true" : undefined} className={chip(i.key === value)}>
          {i.label}
        </Link>
      ))}
    </nav>
  );
}

export function MoreLink({ base, type, next }: { base: string; type: string; next: number }) {
  const q = new URLSearchParams({ ...(type === "all" ? {} : { type }), n: String(next) });
  return (
    <Link href={`${base}?${q}`} replace scroll={false} className="mx-auto block w-fit px-6 py-3 text-[14px] font-medium text-[var(--chalk-muted)] hover:text-[var(--chalk)]">
      더 보기
    </Link>
  );
}
