import Link from "next/link";
import { FOCUS_RING } from "./link-button";

// 목록 쪽 이동 (기획서 부록 C.2: 한 쪽 20개). 한 쪽뿐이면 아무것도 그리지 않는다.
export function Pagination({
  page,
  totalPages,
  hrefFor,
}: {
  page: number;
  totalPages: number;
  hrefFor: (page: number) => string;
}) {
  if (totalPages <= 1) return null;
  return (
    <nav
      aria-label="쪽 이동"
      className="flex items-center justify-center gap-4 text-sm"
    >
      {page > 1 && (
        <Link
          href={hrefFor(page - 1)}
          className={`text-action inline-flex min-h-12 items-center px-4 py-2 font-semibold text-muted ${FOCUS_RING}`}
        >
          이전
        </Link>
      )}
      <span className="tabular-nums text-zinc-600 dark:text-zinc-400">
        {page} / {totalPages}
      </span>
      {page < totalPages && (
        <Link
          href={hrefFor(page + 1)}
          className={`text-action inline-flex min-h-12 items-center px-4 py-2 font-semibold text-muted ${FOCUS_RING}`}
        >
          다음
        </Link>
      )}
    </nav>
  );
}

// 탭·필터용 둥근 링크. 지금 고른 것은 aria-current로 알린다.
export function PillLink({
  href,
  current,
  children,
  variant = "tab",
}: {
  href: string;
  current: boolean;
  children: string;
  variant?: "tab" | "chip";
}) {
  return (
    <Link
      href={href}
      aria-current={current ? "page" : undefined}
      className={`text-action inline-flex h-12 shrink-0 items-center justify-center whitespace-nowrap py-2 text-sm ${FOCUS_RING} ${current ? "font-semibold text-foreground" : "font-medium text-muted"} ${variant === "tab" ? "text-tab px-0" : "chip px-4"}`}
    >
      {children}
    </Link>
  );
}

export function pageNumber(raw: string | string[] | undefined): number {
  const n = Number(Array.isArray(raw) ? raw[0] : raw);
  return Number.isInteger(n) && n > 0 ? n : 1;
}
