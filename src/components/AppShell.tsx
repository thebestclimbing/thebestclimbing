"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Award, ChevronLeft, House, MessageSquare, Plus, Trophy, UserRound } from "lucide-react";
import { AdminMenu, IsAdminContext } from "@/components/AdminMenu";
import { MemberAvatar } from "@/components/gamification/MemberBadge";
import "@/lib/install-prompt";
import { newLogHref } from "@/lib/new-log-href";
import { createClient } from "@/lib/supabase/client";

const MENU = [
  { href: "/", label: "홈", icon: House, match: [] as string[] },
  { href: "/exercise", label: "내 등반", icon: Award, match: ["/exercise", "/member/title"] },
  { href: "/statistics/ranking", label: "랭킹", icon: Trophy, match: ["/statistics"] },
  { href: "/notice", label: "커뮤니티", icon: MessageSquare, match: ["/notice", "/events", "/board", "/feed", "/gallery"] },
];

const under = (pathname: string, base: string) => pathname === base || pathname.startsWith(`${base}/`);
const isActive = (pathname: string, item: (typeof MENU)[number]) =>
  item.href === "/" ? pathname === "/" : item.match.some((m) => under(pathname, m));

/** 하단 탭바를 보여주는 화면. 상세·입력 화면에서는 숨긴다. */
const TAB_PAGES = [
  "/", "/exercise", "/exercise/stamps", "/exercise/challenges", "/exercise/outdoor",
  "/statistics/ranking", "/statistics/outdoor-ranking", "/statistics/member-completions",
  "/notice", "/board", "/gallery",
];

/** 휴대폰 상단 제목. 탭 화면은 큰 제목, 하위 화면(up이 있는 것)은 뒤로가기와 제목을 보여준다. */
const TITLES: { match: RegExp; title: string; up?: string }[] = [
  { match: /^\/exercise(\/(outdoor|stamps|challenges))?$/, title: "내 등반" },
  { match: /^\/exercise\/new$/, title: "오늘 뭐 탔어요?", up: "/exercise" },
  { match: /^\/exercise\/members$/, title: "회원 운동일지", up: "/member" },
  { match: /^\/exercise\/stamps\//, title: "코스", up: "/exercise/stamps" },
  { match: /^\/exercise\/.+\/edit$/, title: "기록 수정", up: "/exercise" },
  { match: /^\/exercise\/outdoor\//, title: "기록 상세", up: "/exercise/outdoor" },
  { match: /^\/exercise\//, title: "기록 상세", up: "/exercise" },
  { match: /^\/statistics\/members\//, title: "회원", up: "/statistics/ranking" },
  { match: /^\/statistics\/kings$/, title: "이달의 기록왕", up: "/statistics/ranking" },
  { match: /^\/statistics\/route-holds$/, title: "루트별 평균 홀드수", up: "/member" },
  { match: /^\/statistics\/route-completions$/, title: "루트별 완등", up: "/member" },
  { match: /^\/statistics/, title: "랭킹" },
  { match: /^\/(notice|board|gallery)$/, title: "커뮤니티" },
  { match: /^\/notice\//, title: "공지", up: "/notice" },
  { match: /^\/events\//, title: "이벤트", up: "/notice" },
  { match: /^\/(board|gallery)\/new$/, title: "글쓰기", up: "/board" },
  { match: /^\/board\//, title: "자유글", up: "/board" },
  { match: /^\/feed\//, title: "사진", up: "/board" },
  { match: /^\/gallery\//, title: "사진", up: "/gallery" },
  { match: /^\/member$/, title: "마이", up: "/" },
  { match: /^\/member\/info$/, title: "내 정보", up: "/member" },
  { match: /^\/member\/vehicle$/, title: "내 차량 정보", up: "/member" },
  { match: /^\/member\/title$/, title: "칭호 바꾸기", up: "/member" },
  { match: /^\/member\/register$/, title: "회원가입", up: "/login" },
  { match: /^\/reservation$/, title: "일일체험 예약", up: "/" },
  { match: /^\/reservation\/guide$/, title: "이용 안내", up: "/reservation" },
  { match: /^\/admin\/routes\/.+/, title: "코스", up: "/admin/routes" },
  { match: /^\/admin\/members\/.+/, title: "회원", up: "/admin/members" },
  { match: /^\/admin\/outdoor-routes\/.+/, title: "외벽문제", up: "/admin/outdoor-routes" },
  { match: /^\/admin\/notices\/.+/, title: "공지", up: "/admin/notices" },
  { match: /^\/admin\/events\/.+/, title: "이벤트", up: "/admin/events" },
  { match: /^\/admin\/board\/.+/, title: "게시판", up: "/admin/board" },
  { match: /^\/admin\/seasons\/.+/, title: "시즌", up: "/admin/seasons" },
  { match: /^\/attendance$/, title: "출석", up: "/" },
];

/** 휴대폰 공통 상단이 없는 화면 (배경 그림 위에 직접 그리거나, 시안에 상단이 없음) */
const OWN_HEADER = ["/", "/statistics/ranking", "/statistics/outdoor-ranking", "/reservation/done", "/login"];
const RESERVATION = { href: "/reservation", label: "예약", icon: House, match: ["/reservation"] };

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  // undefined: 아직 확인 전, null: 비회원
  const [user, setUser] = useState<{ id: string; name: string | null; isAdmin: boolean } | null | undefined>(undefined);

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

  const heading = TITLES.find((t) => t.match.test(pathname));
  const up = heading?.up;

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
            <nav aria-label="주 메뉴" className={`ml-11 flex items-center gap-6 lg:gap-8 ${user === undefined ? "invisible" : ""}`}>
              {(user === null ? [RESERVATION] : [...MENU, RESERVATION]).map((item) => {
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
              {user ? (
                <>
                  <Link href={newLogHref()} className="flex h-[52px] items-center whitespace-nowrap rounded-2xl bg-[var(--primary)] px-[22px] text-[15px] font-semibold text-white hover:bg-[var(--primary-hover)]">기록하기</Link>
                  <Link href="/member" aria-label={`내 정보 ${user.name ?? ""}`} className="flex items-center gap-2 text-[15px] font-semibold text-[var(--chalk)]">{avatar}<span className={user.isAdmin ? "hidden lg:inline" : ""}>{user.name}</span></Link>
                </>
              ) : user === null && pathname !== "/login" ? (
                <Link href="/login" className="flex h-[52px] items-center whitespace-nowrap rounded-2xl bg-[var(--primary-muted)] px-[22px] text-[15px] font-semibold text-[var(--primary)] hover:brightness-95">로그인</Link>
              ) : null}
            </div>
          </div>
        </header>
      )}

      {/* 휴대폰 상단 */}
      {!OWN_HEADER.includes(pathname) && (
        <header className="sticky top-0 z-50 bg-[var(--background)] pt-[var(--safe-area-top)] md:hidden">
          <div className="flex h-16 items-center justify-between px-5">
            {up ? (
              <button type="button" onClick={() => (window.history.length > 1 ? router.back() : router.push(up))} className="-ml-2 flex items-center gap-1.5 py-2 pr-3 text-[18px] font-semibold text-[var(--chalk)]">
                <ChevronLeft className="h-7 w-7" aria-hidden /><span className="sr-only">뒤로 가기, </span>{heading.title}
              </button>
            ) : heading ? <span className="font-display text-[27px] text-[var(--chalk)]">{heading.title}</span>
              : <Link href="/" className="font-display text-[20px] text-[var(--chalk)]">BestClimb</Link>}
            {up ? null : user ? (
              <div className="flex items-center gap-3">
                <AdminMenu align="right" className="rounded-full bg-[var(--primary-muted)] py-2 pl-4 pr-3 text-[13px] font-semibold text-[var(--primary)]" />
                <Link href="/member" aria-label="마이">{avatar}</Link>
              </div>
            ) : user === null ? (
              <Link href="/login" className="rounded-full bg-[var(--primary-muted)] px-4 py-2 text-[13px] font-semibold text-[var(--primary)]">로그인</Link>
            ) : null}
          </div>
        </header>
      )}

      {isHome ? <main>{children}</main> : (
        <main className="mx-auto max-w-[1160px] px-5 pb-8 md:pb-10">{children}</main>
      )}

      {showTabBar && (
        <nav aria-label="하단 메뉴" className="tab-bar-height fixed inset-x-0 bottom-0 z-50 rounded-t-[24px] bg-white shadow-[0_-4px_20px_rgba(23,60,38,.08)] md:hidden" style={{ paddingBottom: "var(--safe-area-bottom)" }}>
          <div className="grid h-[72px] grid-cols-5 items-center px-3">
            {MENU.slice(0, 2).map((item) => <Tab key={item.href} item={item} active={isActive(pathname, item)} />)}
            <Link href={newLogHref()} aria-label="기록하기" className="mx-auto flex h-[54px] w-[54px] items-center justify-center rounded-full bg-[var(--primary)] text-white active:scale-95">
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
