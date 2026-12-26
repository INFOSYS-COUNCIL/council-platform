"use client";

import { useState } from "react";
import { Icon } from "@/components/ui/icon";

// 지원자 이름을 치는 대로 목록을 거른다(서버에 다시 묻지 않는다). target 안의 [data-applicant] 항목을 숨긴다
export function NameFilter({ target }: { target: string }) {
  const [shown, setShown] = useState<number | null>(null);
  return (
    <div className="relative min-w-48 flex-1">
      <label htmlFor="applicant-filter" className="sr-only">
        지원자 이름 검색
      </label>
      <span className="pointer-events-none absolute top-4 left-4 text-muted">
        <Icon name="search" />
      </span>
      <input
        id="applicant-filter"
        type="search"
        placeholder="지원자 이름 검색"
        autoComplete="off"
        onChange={(e) => {
          const q = e.target.value.trim();
          let count = 0;
          document
            .querySelectorAll<HTMLElement>(`#${target} [data-applicant]`)
            .forEach((el) => {
              const hit = !q || (el.dataset.applicant ?? "").includes(q);
              el.hidden = !hit;
              if (hit && el.offsetParent !== null) count++;
            });
          setShown(q ? count : null);
        }}
        className="min-h-12 w-full rounded-lg border border-zinc-300 bg-surface pr-4 pl-10 text-sm dark:border-zinc-700"
      />
      <p
        role="status"
        className={shown === null ? "sr-only" : "mt-2 text-xs text-muted"}
      >
        {shown === null
          ? ""
          : shown === 0
            ? "이름이 맞는 지원자가 없습니다."
            : `${shown}명`}
      </p>
    </div>
  );
}
