"use client";

import { CouncilLogo } from "@/components/ui/council-logo";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon, type IconName } from "@/components/ui/icon";
import { FOCUS_RING } from "@/components/ui/link-button";

const NAV: { href: string; label: string; icon: IconName }[] = [
  { href: "/student", label: "홈", icon: "home" },
  { href: "/suggestions/new", label: "건의하기", icon: "edit" },
  { href: "/suggestions", label: "내 건의", icon: "chat" },
  { href: "/suggestions/public", label: "모두의 건의", icon: "globe" },
  { href: "/photos", label: "과 활동", icon: "image" },
];

export function StudentNav({
  platformName,
  logoUrl,
  loggedIn,
}: {
  platformName: string;
  logoUrl: string;
  loggedIn: boolean;
}) {
  const path = usePathname();
  const current = NAV.filter(
    (item) => path === item.href || path.startsWith(`${item.href}/`),
  ).sort((a, b) => b.href.length - a.href.length)[0]?.href;
  return (
    <header className="sticky top-0 z-30 border-b border-zinc-200 bg-surface/95 backdrop-blur-lg dark:border-zinc-800">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-4 sm:px-8">
        <Link
          href={loggedIn ? "/student" : "/"}
          className={`flex items-center gap-3 rounded-lg ${FOCUS_RING}`}
        >
          <CouncilLogo src={logoUrl} size={36} />
          <span>
            <span className="block text-sm font-semibold">{platformName}</span>
            <span className="block text-xs text-muted">학생 서비스</span>
          </span>
        </Link>
        <Link
          href={loggedIn ? "/me" : "/login"}
          className={`text-action inline-flex min-h-11 items-center gap-2 px-3 text-sm font-semibold text-muted ${FOCUS_RING}`}
        >
          <Icon name="user" />
          {loggedIn ? "내 계정" : "로그인"}
        </Link>
      </div>
      <nav
        aria-label="학생 메뉴"
        className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-4 sm:px-7"
      >
        {NAV.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            prefetch={false}
            aria-current={item.href === current ? "page" : undefined}
            className={`flex min-h-12 shrink-0 items-center gap-2 border-b-2 px-3 text-sm ${FOCUS_RING} ${item.href === current ? "border-accent font-semibold text-accent" : "border-transparent text-muted hover:text-foreground"}`}
          >
            <Icon name={item.icon} />
            {item.label}
          </Link>
        ))}
      </nav>
    </header>
  );
}
