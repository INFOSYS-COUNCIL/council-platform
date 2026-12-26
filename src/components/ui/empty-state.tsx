import type { ReactNode } from "react";
import { Icon } from "./icon";

// 빈 목록 표시 (기획서 부록 C.2). action에는 만들 권한이 있는 사용자에게만 버튼을 넘긴다.
export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="empty-state flex flex-col items-center gap-2 rounded-xl border border-dashed border-zinc-200 bg-surface px-6 py-6 text-center dark:border-zinc-800">
      <span
        aria-hidden="true"
        className="grid size-10 place-items-center rounded-full bg-zinc-100 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400"
      >
        <Icon name="inbox" />
      </span>
      <p className="font-medium">{title}</p>
      {description && (
        <p className="max-w-sm text-sm text-zinc-600 dark:text-zinc-400">
          {description}
        </p>
      )}
      {action}
    </div>
  );
}
