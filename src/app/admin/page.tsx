import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { card } from "@/components/ui/kit";
import { ADMIN_LINKS } from "@/lib/admin-links";
import { requireAdminPage } from "@/lib/require-admin";

export default async function AdminPage() {
  await requireAdminPage("/admin");
  return (
    <div className="mx-auto max-w-[1080px] pb-6 pt-4 md:py-9">
      <h1 className="mb-4 font-display text-[28px] leading-9 text-[var(--chalk)]">관리자</h1>
      <ul className="grid grid-cols-2 gap-2.5 md:grid-cols-3 md:gap-4">
        {ADMIN_LINKS.map((l) => (
          <li key={l.key}>
            <Link href={l.href} className={`${card} flex h-[72px] items-center justify-between px-[18px] text-[15px] font-semibold text-[var(--chalk)] hover:text-[var(--primary)] md:px-[22px]`}>
              {l.label}<ChevronRight className="h-4 w-4 text-[#a9b2ad]" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
