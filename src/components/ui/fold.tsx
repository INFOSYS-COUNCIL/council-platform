import type { ReactNode } from "react";
import { Icon } from "@/components/ui/icon";

// 설정 목록의 한 줄. 이름과 지금 값만 보이고, 누르면 아래로 입력칸이 펼쳐진다.
// 여러 줄을 <FoldList>로 묶어 카드 하나 안에 둔다(페이지 제목보다 낮은 위계).
export function FoldList({ children }: { children: ReactNode }) {
  return (
    <div className="workspace-panel divide-y divide-zinc-200 overflow-hidden dark:divide-zinc-800">
      {children}
    </div>
  );
}

export function Fold({ title, summary, children }: { title: string; summary?: ReactNode; children: ReactNode }) {
  return (
    <details className="group">
      <summary className="flex min-h-14 cursor-pointer list-none items-center gap-4 px-4 py-4 hover:bg-zinc-50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent sm:px-6 dark:hover:bg-zinc-900">
        <span className="w-32 shrink-0 font-medium">{title}</span>
        <span className="min-w-0 flex-1 truncate text-sm text-muted">{summary}</span>
        <span className="inline-flex shrink-0 items-center gap-2 text-sm font-medium text-accent">
          <span className="group-open:hidden">수정</span>
          <span className="hidden group-open:inline">접기</span>
          <span className="transition-transform group-open:rotate-180">
            <Icon name="chevron-down" />
          </span>
        </span>
      </summary>
      <div className="bg-zinc-50/60 px-4 pb-6 pt-2 sm:px-6 dark:bg-zinc-900/40">{children}</div>
    </details>
  );
}
