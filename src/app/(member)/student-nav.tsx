"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { Icon, type IconName } from "@/components/ui/icon";
import { FOCUS_RING } from "@/components/ui/link-button";

const NAV: { href: string; label: string; icon: IconName }[] = [
  { href: "/", label: "홈", icon: "home" },
  { href: "/suggestions/new", label: "건의하기", icon: "edit" },
  { href: "/suggestions", label: "내 건의", icon: "chat" },
  { href: "/suggestions/public", label: "모두의 건의", icon: "globe" },
  { href: "/photos", label: "갤러리", icon: "image" },
  { href: "/recruit", label: "학생회 모집", icon: "user" },
];

// 학생 화면 위쪽 메뉴: 한 줄. 왼쪽에 메뉴, 오른쪽 끝에 내 계정.
// studentView: 학생회 구성원이 학생 페이지에 와 있으면 오른쪽에 "학생회 페이지" 버튼을 둔다(회장단이 등록한 사람에게만 보인다).
// autoHide(메인 화면): 평소엔 숨었다가 마우스를 화면 맨 위로 올리거나 키보드로 들어오면 내려온다.
//   마우스가 없는 기기(터치)에서는 숨길 수 없으니 그냥 보인다. 계정 버튼은 end로 받아 맨 오른쪽에 둔다.
export function StudentNav({
  loggedIn,
  studentView = false,
  autoHide = false,
  reviewer = false,
  end,
}: {
  loggedIn: boolean;
  studentView?: boolean;
  autoHide?: boolean;
  // 학생회가 아니지만 모집 열람자로 지정된 사람에게 지원서 검토 메뉴를 보인다
  reviewer?: boolean;
  end?: ReactNode;
}) {
  const path = usePathname();
  const account = loggedIn
    ? { href: "/me", label: "내 계정", icon: "user" as IconName }
    : { href: "/login", label: "로그인", icon: "user" as IconName };
  const nav = reviewer
    ? [
        ...NAV,
        { href: "/recruitment", label: "지원서 검토", icon: "doc" as IconName },
      ]
    : NAV;
  const items = autoHide ? nav : [...nav, account];
  const current = items
    .filter(
      (item) =>
        path === item.href ||
        (item.href !== "/" && path.startsWith(`${item.href}/`)),
    )
    .sort((a, b) => b.href.length - a.href.length)[0]?.href;
  const tab = (href: string) =>
    `flex min-h-14 shrink-0 items-center gap-2 border-b-2 px-3 text-sm ${FOCUS_RING} ${href === current ? "border-accent font-semibold text-accent" : "border-transparent text-muted hover:text-foreground"}`;
  const header = (
    <header
      className={`border-b border-zinc-200 bg-surface/95 backdrop-blur-lg dark:border-zinc-800 ${
        autoHide
          ? "transition-transform duration-200 [@media(hover:hover)]:absolute [@media(hover:hover)]:inset-x-0 [@media(hover:hover)]:top-0 [@media(hover:hover)]:-translate-y-full [@media(hover:hover)]:group-focus-within:translate-y-0 [@media(hover:hover)]:group-hover:translate-y-0"
          : "sticky top-0 z-30"
      }`}
    >
      <nav
        aria-label="학생 메뉴"
        className="mx-auto flex max-w-6xl items-center gap-1 overflow-x-auto px-4 sm:px-7"
      >
        {items.map((item, i) => (
          <Link
            key={item.href}
            href={item.href}
            prefetch={false}
            aria-current={item.href === current ? "page" : undefined}
            className={`${tab(item.href)} ${!autoHide && i === items.length - 1 ? "ml-auto" : ""}`}
          >
            <Icon name={item.icon} />
            {item.label}
          </Link>
        ))}
        {end && <div className="ml-auto flex shrink-0 items-center">{end}</div>}
        {studentView && (
          // 화면 틀이 바뀌므로 새로 불러온다(Link는 레이아웃을 다시 그리지 않는다)
          <a
            href="/student-view?off"
            className={`text-action text-action-primary my-2 inline-flex min-h-10 shrink-0 items-center gap-2 px-3 text-sm font-semibold ${FOCUS_RING}`}
          >
            <Icon name="settings" />
            학생회 페이지
          </a>
        )}
      </nav>
    </header>
  );
  if (!autoHide) return header;
  // 화면 맨 위 띠(h-16, 약 64px)에 마우스가 닿으면 메뉴가 내려오고, 메뉴 위에 있는 동안 계속 보인다
  return (
    <div className="group relative z-40 [@media(hover:hover)]:fixed [@media(hover:hover)]:inset-x-0 [@media(hover:hover)]:top-0 [@media(hover:hover)]:h-16">
      {header}
    </div>
  );
}
