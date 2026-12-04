"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { AdminRoute } from "@/lib/admin/routes";

const FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";

// 관리 화면 위쪽 세부 메뉴. 묶음(사용자 관리·조직 관리 등)은 사이드바에서 고르고, 여기는 지금 묶음 안의 화면만 탭으로 보인다.
export function AdminNav({ routes }: { routes: (Pick<AdminRoute, "href" | "label" | "group"> & { hideTab?: boolean })[] }) {
  const pathname = usePathname();
  const current = routes.find((r) => pathname === r.href || pathname.startsWith(`${r.href}/`));
  // 숨긴 탭은 그 화면에 와 있을 때만 보인다
  const siblings = routes.filter((r) => r.group === current?.group && (!r.hideTab || r === current));
  if (siblings.length < 2) return null;

  return (
    <nav aria-label={`${current!.group} 메뉴`}>
      <ul className="flex flex-wrap gap-1">
        {siblings.map((r) => {
          const active = r.href === current!.href;
          return (
            <li key={r.href}>
              <Link
                href={r.href}
                aria-current={active ? "page" : undefined}
                className={`block rounded-full border px-3 py-1 text-sm ${FOCUS} ${active
                    ? "border-foreground bg-foreground font-semibold text-background"
                    : "border-zinc-300 text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
                  }`}
              >
                {r.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
