"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { SelectMenu } from "@/components/ui/select-menu";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { taskListHref, type TaskListParams } from "@/lib/tasks/list-params";

export function TaskControls({ params }: { params: TaskListParams }) {
  const router = useRouter();
  const [query, setQuery] = useState(params.q);
  const [pending, startTransition] = useTransition();
  const update = (change: Partial<TaskListParams>) =>
    startTransition(() =>
      router.replace(taskListHref(params, { q: query, ...change, page: 1 }), {
        scroll: false,
      }),
    );
  const active = !!(
    params.q ||
    params.status ||
    params.due !== "all" ||
    params.sort !== "status"
  );
  return (
    <div className="flex flex-wrap items-center gap-3 p-4" aria-busy={pending}>
      <form
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          update({});
        }}
        className="flex min-w-0 flex-1 items-center gap-2 sm:min-w-60"
      >
        <label htmlFor="task-search" className="sr-only">
          업무 검색
        </label>
        <div className="relative min-w-0 flex-1">
          <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted">
            <Icon name="search" />
          </span>
          <input
            id="task-search"
            type="search"
            value={query}
            maxLength={80}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="업무 제목 검색"
            className="h-11 w-full rounded-xl border border-transparent bg-zinc-100 pr-3 pl-10 text-sm placeholder:text-muted focus:bg-surface focus:outline-2 focus:outline-accent dark:bg-zinc-800"
          />
        </div>
        <Button
          type="submit"
          variant="secondary"
          icon="search"
          disabled={pending}
        >
          검색
        </Button>
      </form>
      <div className="flex flex-wrap items-center gap-2">
        <SelectMenu
          label="마감"
          icon="clock"
          value={params.due}
          disabled={pending}
          onChange={(due) => update({ due: due as TaskListParams["due"] })}
          options={[
            { value: "all", label: "모든 기한" },
            { value: "overdue", label: "마감 지남" },
            { value: "today", label: "오늘 마감" },
            { value: "soon", label: "마감 임박" },
          ]}
        />
        <SelectMenu
          label="정렬"
          icon="sort"
          value={params.sort}
          disabled={pending}
          onChange={(sort) => update({ sort: sort as TaskListParams["sort"] })}
          options={[
            { value: "status", label: "상태순" },
            { value: "due", label: "마감일순" },
            { value: "newest", label: "최근 생성순" },
          ]}
        />
        {active && (
          <Button
            variant="secondary"
            icon="reset"
            disabled={pending}
            onClick={() => {
              setQuery("");
              update({ q: "", status: null, due: "all", sort: "status" });
            }}
          >
            초기화
          </Button>
        )}
      </div>
      {pending && (
        <span role="status" className="text-xs text-muted">
          불러오는 중…
        </span>
      )}
    </div>
  );
}
