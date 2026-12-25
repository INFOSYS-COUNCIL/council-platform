"use client";

import { useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import { changeTaskPriority, changeTaskStatus } from "@/app/(member)/tasks/actions";
import { initialActionState } from "@/lib/actions/result";
import type { TaskPriority, TaskStatus } from "@/lib/tasks/labels";

// 상태·우선순위 배지를 누르면 바꿀 수 있는 값이 바로 아래 열린다. 바꿀 수 있는 사람에게만 보여 주며, 실제 검사는 DB 함수가 한다.
// children: 배지 모양(업무는 TaskStatusBadge·TaskPriorityBadge, 재무 문서는 그 화면의 배지)
export function StatusMenu({
  taskId,
  options,
  field = "status",
  children,
}: {
  taskId: string;
  options: { value: TaskStatus | TaskPriority; label: string }[];
  field?: "status" | "priority";
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    ref.current?.querySelector<HTMLButtonElement>("[role=menuitem]")?.focus();
    const onPointer = (e: PointerEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      ref.current?.querySelector("button")?.focus();
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const choose = (value: string) => {
    setOpen(false);
    setError("");
    const form = new FormData();
    form.set("task_id", taskId);
    form.set(field, value);
    start(async () => {
      const result = await (field === "status" ? changeTaskStatus : changeTaskPriority)(initialActionState, form);
      if (result.status === "error") setError(result.message);
    });
  };

  if (options.length === 0) return <>{children}</>;
  return (
    // 목록 줄(링크) 안에 있어도 누르면 이동하지 않고 메뉴만 연다
    <div
      ref={ref}
      className="relative inline-flex flex-col items-start"
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
      }}
    >
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={field === "status" ? "상태 바꾸기" : "우선순위 바꾸기"}
        disabled={pending}
        className="inline-flex cursor-pointer items-center rounded-full pointer-coarse:min-h-11 pointer-coarse:min-w-11 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:opacity-60"
      >
        {children}
      </button>
      {open && (
        <div role="menu" className="absolute top-full left-0 z-30 mt-1 w-36 rounded-lg border border-zinc-200 bg-surface p-1 shadow-lg dark:border-zinc-800">
          {options.map((o) => (
            <button
              key={o.value}
              type="button"
              role="menuitem"
              onClick={() => choose(o.value)}
              className="flex h-9 w-full pointer-coarse:h-11 items-center rounded-md px-3 text-left text-sm hover:bg-zinc-100 focus-visible:outline-2 focus-visible:outline-accent dark:hover:bg-zinc-800"
            >
              {o.label}
            </button>
          ))}
        </div>
      )}
      {error && (
        <p role="alert" className="mt-1 text-xs text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
