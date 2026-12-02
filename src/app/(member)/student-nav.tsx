"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon, type IconName } from "@/components/ui/icon";
import { FOCUS_RING } from "@/components/ui/link-button";

const NAV: { href: string; label: string; icon: IconName }[] = [
  { href: "/", label: "홈", icon: "home" },
  { href: "/suggestions/new", label: "건의하기", icon: "edit" },
  { href: "/suggestions", label: "내 건의", icon: "chat" },
  { href: "/suggestions/public", label: "모두의 건의", icon: "globe" },
  { href: "/photos", label: "과 활동", icon: "image" },
];

// 학생 화면 위쪽 메뉴: 한 줄. 왼쪽에 메뉴, 오른쪽 끝에 내 계정(로그인).
export function StudentNav({ loggedIn, studentView = false }: { loggedIn: boolean; studentView?: boolean }) {
  const path = usePathname();
  const items = [...NAV, loggedIn ? { href: "/me", label: "내 계정", icon: "user" as IconName } : { href: "/login", label: "로그인", icon: "user" as IconName }];
  const current = items
    .filter((item) => path === item.href || (item.href !== "/" && path.startsWith(`${item.href}/`)))
    .sort((a, b) => b.href.length - a.href.length)[0]?.href;
  const tab = (href: string) =>
    `flex min-h-14 shrink-0 items-center gap-2 border-b-2 px-3 text-sm ${FOCUS_RING} ${href === current ? "border-accent font-semibold text-accent" : "border-transparent text-muted hover:text-foreground"}`;
  return (
    <header className="sticky top-0 z-30 border-b border-zinc-200 bg-surface/95 backdrop-blur-lg dark:border-zinc-800">
      {studentView && (
        <div role="status" className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 bg-accent px-4 py-2 text-sm text-on-accent">
          <span>일반 학생 화면을 미리 보는 중입니다. 권한과 데이터는 회장단 계정 그대로입니다.</span>
          {/* 화면 틀이 바뀌므로 새로 불러온다(Link는 레이아웃을 다시 그리지 않는다) */}
          <a href="/student-view?off" className={`rounded font-semibold underline underline-offset-2 ${FOCUS_RING}`}>
            학생회 화면으로 돌아가기
          </a>
        </div>
      )}
      <nav aria-label="학생 메뉴" className="mx-auto flex max-w-6xl items-center gap-1 overflow-x-auto px-4 sm:px-7">
        {items.map((item, i) => (
          <Link
            key={item.href}
            href={item.href}
            prefetch={false}
            aria-current={item.href === current ? "page" : undefined}
            className={`${tab(item.href)} ${i === items.length - 1 ? "ml-auto" : ""}`}
          >
            <Icon name={item.icon} />
            {item.label}
          </Link>
        ))}
      </nav>
    </header>
  );
}
