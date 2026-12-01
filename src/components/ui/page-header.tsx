import type { ReactNode } from "react";
import { Icon, type IconName } from "./icon";

// 화면 제목. 한 화면에 h1은 이것 하나만 둔다.
export function PageHeader({
  title,
  description,
  actions,
  icon = "doc",
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
  icon?: IconName;
}) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-200 pb-5 dark:border-zinc-800">
      <div className="min-w-0 space-y-2">
        <h1 className="flex items-center gap-3 text-2xl font-semibold tracking-tight text-foreground sm:text-[28px]">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent">
            <Icon name={icon} className="size-5" />
          </span>
          {title}
        </h1>
        {description && (
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            {description}
          </p>
        )}
      </div>
      {actions && (
        <div className="flex flex-wrap items-center gap-2">{actions}</div>
      )}
    </header>
  );
}
