"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { Icon, type IconName } from "@/components/ui/icon";
import { FOCUS_RING } from "@/components/ui/link-button";
import { NotificationBell } from "./notification-bell";

const NAV: { href: string; label: string; icon: IconName }[] = [
  { href: "/", label: "홈", icon: "home" },
  { href: "/suggestions/new", label: "건의하기", icon: "edit" },
  { href: "/suggestions", label: "내 건의", icon: "chat" },
  { href: "/suggestions/public", label: "모두의 건의", icon: "globe" },
  { href: "/photos", label: "갤러리", icon: "image" },
  { href: "/recruit", label: "학생회 모집", icon: "user" },
];

// 폰 아래 탭바에 바로 보이는 메뉴. 나머지는 "더보기"에 넣는다.
// 로그인 전에는 갤러리 대신 로그인을 둔다(더보기 안에만 있으면 찾기 어렵다).
const PRIMARY = ["/", "/suggestions/new", "/recruit", "/photos"];
const PRIMARY_LOGGED_OUT = ["/", "/suggestions/new", "/recruit", "/login"];
const SHORT: Record<string, string> = { "/recruit": "모집" };

// 학생 메뉴. PC(sm 이상)는 위쪽 한 줄(왼쪽 메뉴, 오른쪽 끝 내 계정), 폰은 아래 고정 탭바(+더보기).
// overlay(메인 화면): PC에서 위쪽 메뉴를 첫 화면 위에 겹쳐 둔다(안쪽 스크롤바 너비만큼 비워 다른 화면과 위치를 맞춘다). 계정 버튼은 end로 받아 맨 오른쪽(폰은 더보기 안)에 둔다.
export function StudentNav({
  loggedIn,
  overlay = false,
  reviewer = false,
  bell = false,
  end,
}: {
  loggedIn: boolean;
  overlay?: boolean;
  // 학생회가 아니지만 모집 열람자로 지정된 사람에게 지원서 검토 메뉴를 보인다
  reviewer?: boolean;
  // 학생에게만 종을 보인다. 학생회 구성원이 학생 화면을 볼 때는 학생회 알림이 섞이지 않게 숨긴다
  bell?: boolean;
  end?: ReactNode;
}) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const account = loggedIn
    ? { href: "/me", label: "내 계정", icon: "user" as IconName }
    : { href: "/login", label: "로그인", icon: "user" as IconName };
  const nav = reviewer
    ? [
        ...NAV,
        { href: "/recruitment", label: "지원서 검토", icon: "doc" as IconName },
      ]
    : NAV;
  const items = end ? nav : [...nav, account];
  const current = items
    .filter(
      (item) =>
        path === item.href ||
        (item.href !== "/" && path.startsWith(`${item.href}/`)),
    )
    .sort((a, b) => b.href.length - a.href.length)[0]?.href;
  const primary = loggedIn ? PRIMARY : PRIMARY_LOGGED_OUT;
  const more = items.filter((item) => !primary.includes(item.href));
  const moreCurrent = more.some((item) => item.href === current);
  const tab = (href: string) =>
    `flex min-h-14 shrink-0 items-center gap-2 border-b-2 px-3 text-sm ${FOCUS_RING} ${href === current ? "border-foreground font-semibold text-foreground" : "border-transparent text-muted hover:text-foreground"}`;
  const bottomTab = (active: boolean) =>
    `flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px] ${FOCUS_RING} ${active ? "font-semibold text-accent" : "text-muted"}`;
  return (
    <>
      <header
        className={`${bell ? "" : "hidden sm:block"} bg-surface/95 backdrop-blur-lg ${
          overlay
            ? "absolute inset-x-0 top-0 z-40 overflow-y-hidden [scrollbar-gutter:stable]"
            : "sticky top-0 z-30"
        }`}
      >
        {/* 폰에서는 종만 남는다 */}
        <div className="mx-auto flex min-h-14 max-w-6xl items-center justify-end gap-2 px-5">
          <nav
            aria-label="학생 메뉴"
            className="hidden min-w-0 flex-1 items-center gap-1 overflow-x-auto sm:flex"
          >
            {items.map((item, i) => (
              <Link
                key={item.href}
                href={item.href}
                prefetch={false}
                aria-current={item.href === current ? "page" : undefined}
                className={`${tab(item.href)} ${!end && i === items.length - 1 ? "ml-auto" : ""}`}
              >
                {item.label}
              </Link>
            ))}
            {end && (
              <div className="ml-auto flex shrink-0 items-center">{end}</div>
            )}
          </nav>
          {bell && (
            <NotificationBell panelClassName="lg:right-[max(1rem,calc(50vw-36rem))]" />
          )}
        </div>
      </header>
      {/* 폰: 아래 고정 탭바. 본문은 아래 여백(pb-24)으로 가리지 않게 한다 */}
      <nav
        aria-label="학생 메뉴"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-zinc-200 bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-lg sm:hidden dark:border-zinc-800"
        onKeyDown={(e) => {
          if (e.key === "Escape") setOpen(false);
        }}
      >
        {/* 바깥을 누르면 닫힌다 */}
        {open && (
          <div
            aria-hidden="true"
            className="fixed inset-0 -z-10"
            onClick={() => setOpen(false)}
          />
        )}
        {open && (
          <div
            id="student-more"
            className="absolute inset-x-3 bottom-full mb-2 space-y-1 rounded-xl border border-zinc-200 bg-surface p-2 shadow-lg dark:border-zinc-800"
          >
            {more.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                prefetch={false}
                onClick={() => setOpen(false)}
                aria-current={item.href === current ? "page" : undefined}
                className={`flex min-h-11 items-center gap-3 rounded-md px-3 text-sm ${FOCUS_RING} ${item.href === current ? "font-semibold text-accent" : ""}`}
              >
                <Icon name={item.icon} />
                {item.label}
              </Link>
            ))}
            {end && <div onClick={() => setOpen(false)}>{end}</div>}
          </div>
        )}
        <div className="grid grid-cols-5">
          {primary
            .map((href) => [...items, account].find((i) => i.href === href)!)
            .map((item) => (
              <Link
                key={item.href}
                href={item.href}
                prefetch={false}
                aria-current={item.href === current ? "page" : undefined}
                className={bottomTab(item.href === current)}
              >
                <Icon name={item.icon} />
                {SHORT[item.href] ?? item.label}
              </Link>
            ))}
          <button
            type="button"
            aria-expanded={open}
            aria-controls="student-more"
            onClick={() => setOpen((v) => !v)}
            className={bottomTab(open || moreCurrent)}
          >
            <Icon name="menu" />
            더보기
          </button>
        </div>
      </nav>
    </>
  );
}
