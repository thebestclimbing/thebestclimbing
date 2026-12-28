"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type MouseEvent } from "react";
import { Award, House, MessageSquare, Plus, Trophy, UserRound } from "lucide-react";
import { AdminMenu, IsAdminContext } from "@/components/AdminMenu";
import { MemberAvatar } from "@/components/gamification/MemberBadge";
import { newLogHref } from "@/lib/new-log-href";
import { createClient } from "@/lib/supabase/client";

const MENU = [
  { href: "/", label: "홈", icon: House, match: [] as string[] },
  { href: "/exercise", label: "내 등반", icon: Award, match: ["/exercise"] },
  { href: "/statistics/ranking", label: "랭킹", icon: Trophy, match: ["/statistics"] },
  { href: "/notice", label: "커뮤니티", icon: MessageSquare, match: ["/notice", "/events", "/board", "/feed", "/gallery"] },
];

const under = (pathname: string, base: string) => pathname === base || pathname.startsWith(`${base}/`);
const isActive = (pathname: string, item: (typeof MENU)[number]) =>
  item.href === "/" ? pathname === "/" : item.match.some((m) => under(pathname, m));

/** 하단 탭바를 보여주는 화면. 상세·입력 화면에서는 숨긴다. */
const TAB_PAGES = [
  "/", "/exercise", "/exercise/stamps", "/exercise/challenges", "/exercise/outdoor",
  "/statistics", "/statistics/ranking", "/statistics/outdoor-ranking", "/statistics/member-completions",
  "/statistics/route-holds", "/statistics/route-completions",
  "/notice", "/events", "/board", "/feed", "/gallery", "/member", "/reservation", "/attendance",
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<{ id: string; name: string | null; isAdmin: boolean } | null>(null);

  useEffect(() => {
    let alive = true;
    const supabase = createClient();
    supabase.auth.getUser().then(async ({ data: { user: u } }) => {
      if (!u) {
        if (alive) setUser(null);
        return;
      }
      const { data } = await supabase.from("profiles").select("name, role").eq("id", u.id).single();
      if (alive) setUser({ id: u.id, name: data?.name ?? null, isAdmin: data?.role === "admin" });
    });
    return () => { alive = false; };
  }, [pathname]);

  if (under(pathname, "/shop") || under(pathname, "/games/speed-climbing")) return <>{children}</>;

  const isHome = pathname === "/";
  const showTabBar = TAB_PAGES.includes(pathname);

  // 이미 운동일지에 있어도 입력 폼이 다시 열리도록 매번 다른 주소로 이동한다
  function openNewLog(e: MouseEvent) {
    if (e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    router.push(`/exercise?new=${Date.now()}`);
  }

  const avatar = (
    <MemberAvatar profileId={user?.id} className="h-10 w-10">
      <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--primary-muted)] text-[var(--primary)]"><UserRound className="h-5 w-5" aria-hidden /></span>
    </MemberAvatar>
  );

  return (
    <IsAdminContext value={user?.isAdmin ?? false}>
      {/* PC 상단 메뉴 (출석 태블릿 화면에서는 숨김) */}
      {pathname !== "/attendance" && (
        <header className="sticky top-0 z-50 hidden bg-white shadow-[0_1px_0_var(--border)] md:block">
          <div className="mx-auto flex h-[84px] max-w-[1160px] items-center px-5">
            <Link href="/" className="font-display text-[27px] text-[var(--chalk)]">BestClimb</Link>
            <nav aria-label="주 메뉴" className="ml-11 flex items-center gap-6 lg:gap-8">
              {[...MENU, { href: "/reservation", label: "예약", icon: House, match: ["/reservation"] }].map((item) => {
                const active = isActive(pathname, item);
                return (
                  <Link key={item.href} href={item.href} aria-current={active ? "page" : undefined}
                    className={`whitespace-nowrap text-[15px] transition hover:text-[var(--primary)] ${active ? "font-semibold text-[var(--primary)]" : "font-medium text-[#4b5a52]"}`}>
                    {item.label}
                  </Link>
                );
              })}
              <AdminMenu className={`text-[15px] hover:text-[var(--primary)] ${under(pathname, "/admin") ? "font-semibold text-[var(--primary)]" : "font-medium text-[#4b5a52]"}`} />
            </nav>
            <div className="ml-auto flex items-center gap-6 lg:gap-11">
              <Link href={newLogHref()} onClick={openNewLog} className="flex h-[52px] items-center whitespace-nowrap rounded-2xl bg-[var(--primary)] px-[22px] text-[15px] font-semibold text-white hover:bg-[var(--primary-hover)]">기록하기</Link>
              {user ? (
                <Link href="/member" aria-label={`내 정보 ${user.name ?? ""}`} className="flex items-center gap-2 text-[15px] font-semibold text-[var(--chalk)]">{avatar}<span className={user.isAdmin ? "hidden lg:inline" : ""}>{user.name}</span></Link>
              ) : (
                <Link href="/login" className="whitespace-nowrap text-[15px] font-semibold text-[var(--chalk)]">로그인</Link>
              )}
            </div>
          </div>
        </header>
      )}

      {/* 휴대폰 상단 (홈은 배경 그림 위에 직접 그린다) */}
      {!isHome && (
        <header className="sticky top-0 z-50 bg-[var(--background)] pt-[var(--safe-area-top)] md:hidden">
          <div className="flex h-16 items-center justify-between px-5">
            <Link href="/" className="font-display text-[20px] text-[var(--chalk)]">BestClimb</Link>
            {user ? (
              <div className="flex items-center gap-3">
                <AdminMenu align="right" className="rounded-full bg-[var(--primary-muted)] py-2 pl-4 pr-3 text-[13px] font-semibold text-[var(--primary)]" />
                <Link href="/member" aria-label="마이">{avatar}</Link>
              </div>
            ) : (
              <Link href="/login" className="rounded-full bg-[var(--primary-muted)] px-4 py-2 text-[13px] font-semibold text-[var(--primary)]">로그인</Link>
            )}
          </div>
        </header>
      )}

      {isHome ? <main>{children}</main> : (
        <main className="mx-auto max-w-4xl px-4 pb-8 md:pb-0 lg:max-w-5xl lg:px-6 lg:pb-10 xl:max-w-6xl xl:px-8 xl:pb-12">{children}</main>
      )}

      {showTabBar && (
        <nav aria-label="하단 메뉴" className="tab-bar-height fixed inset-x-0 bottom-0 z-50 rounded-t-[24px] bg-white shadow-[0_-4px_20px_rgba(23,60,38,.08)] md:hidden" style={{ paddingBottom: "var(--safe-area-bottom)" }}>
          <div className="grid h-[72px] grid-cols-5 items-center px-3">
            {MENU.slice(0, 2).map((item) => <Tab key={item.href} item={item} active={isActive(pathname, item)} />)}
            <Link href={newLogHref()} onClick={openNewLog} aria-label="기록하기" className="mx-auto flex h-[54px] w-[54px] items-center justify-center rounded-full bg-[var(--primary)] text-white active:scale-95">
              <Plus className="h-7 w-7" aria-hidden />
            </Link>
            {MENU.slice(2).map((item) => <Tab key={item.href} item={item} active={isActive(pathname, item)} />)}
          </div>
        </nav>
      )}
    </IsAdminContext>
  );
}

function Tab({ item, active }: { item: (typeof MENU)[number]; active: boolean }) {
  const Icon = item.icon;
  return (
    <Link href={item.href} aria-current={active ? "page" : undefined}
      className={`flex flex-col items-center gap-1 text-[11px] ${active ? "font-semibold text-[var(--primary)]" : "text-[var(--chalk-muted)]"}`}>
      <Icon className="h-[22px] w-[22px]" aria-hidden />
      {item.label}
    </Link>
  );
}
