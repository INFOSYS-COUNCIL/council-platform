"use client";

import { useRef, useState, useTransition, type ReactNode } from "react";
import type { ActionState } from "@/lib/actions/result";
import { Icon } from "./icon";

export type SortableItem = { id: string; label: string; node: ReactNode };

// 순서가 있는 목록. 줄 왼쪽 ≡ 손잡이를 끌거나(마우스·터치) 손잡이에서 ↑↓ 키로 옮긴다.
// 놓는 순간 onReorder(전체 id 순서)로 저장하고, 실패하면 원래 순서로 되돌린다.
export function SortableList({
  items,
  onReorder,
  disabled = false,
  numbered = false,
  className = "divide-y divide-zinc-200 dark:divide-zinc-800",
  itemClassName = "items-center py-2",
}: {
  items: SortableItem[];
  onReorder: (ids: string[]) => Promise<ActionState>;
  disabled?: boolean;
  numbered?: boolean;
  className?: string;
  itemClassName?: string;
}) {
  const ids = items.map((i) => i.id);
  const key = ids.join(",");
  const [order, setOrder] = useState(ids);
  // 서버에서 새 목록이 오면(추가·삭제·저장 뒤) 그 순서를 따른다
  const [prevKey, setPrevKey] = useState(key);
  if (key !== prevKey) {
    setPrevKey(key);
    setOrder(ids);
  }
  const [drag, setDrag] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [, startTransition] = useTransition();
  const listRef = useRef<HTMLOListElement>(null);
  const byId = new Map(items.map((i) => [i.id, i]));
  const shown = order.filter((id) => byId.has(id));

  const moved = (id: string, to: number) => {
    const next = shown.filter((x) => x !== id);
    next.splice(to, 0, id);
    return next;
  };
  const save = (next: string[]) => {
    if (next.join(",") === key) return;
    startTransition(async () => {
      const result = await onReorder(next);
      if (result.status === "error") {
        setError(result.message);
        setOrder(ids);
      } else setError("");
    });
  };

  return (
    <div>
      <ol ref={listRef} className={className}>
        {shown.map((id, i) => {
          const item = byId.get(id)!;
          return (
            <li
              key={id}
              className={`flex gap-2 ${itemClassName} ${drag === id ? "relative z-10 rounded-lg bg-coral-50 shadow-md dark:bg-zinc-800" : ""}`}
            >
              {!disabled && (
                <button
                  type="button"
                  data-handle={id}
                  aria-label={`${item.label} 순서 바꾸기 (위아래 화살표 키)`}
                  className="grid size-9 shrink-0 cursor-grab touch-none place-items-center rounded-md text-zinc-500 hover:bg-zinc-100 focus-visible:outline-2 focus-visible:outline-accent active:cursor-grabbing dark:text-zinc-400 dark:hover:bg-zinc-800"
                  onPointerDown={(e) => {
                    e.currentTarget.setPointerCapture(e.pointerId);
                    setDrag(id);
                  }}
                  onPointerMove={(e) => {
                    if (drag !== id || !listRef.current) return;
                    // 포인터가 어느 줄의 가운데보다 위에 있는지로 놓을 자리를 정한다
                    const rows = [...listRef.current.children] as HTMLElement[];
                    const from = shown.indexOf(id);
                    let to = rows.findIndex((row) => {
                      const r = row.getBoundingClientRect();
                      return e.clientY < r.top + r.height / 2;
                    });
                    if (to === -1) to = rows.length - 1;
                    else if (to > from) to -= 1;
                    if (to !== from) setOrder(moved(id, to));
                  }}
                  onPointerUp={() => {
                    if (drag !== id) return;
                    setDrag(null);
                    save(shown);
                  }}
                  onPointerCancel={() => {
                    setDrag(null);
                    setOrder(ids);
                  }}
                  onKeyDown={(e) => {
                    if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
                    e.preventDefault();
                    const from = shown.indexOf(id);
                    const to = from + (e.key === "ArrowUp" ? -1 : 1);
                    if (to < 0 || to >= shown.length) return;
                    const next = moved(id, to);
                    setOrder(next);
                    save(next);
                    // 줄이 옮겨져도 손잡이에 초점을 둔다
                    requestAnimationFrame(() =>
                      listRef.current
                        ?.querySelector<HTMLElement>(`[data-handle="${id}"]`)
                        ?.focus(),
                    );
                  }}
                >
                  <Icon name="menu" />
                </button>
              )}
              {numbered && (
                <span className="w-6 shrink-0 text-sm tabular-nums text-muted">
                  {i + 1}.
                </span>
              )}
              <div className="min-w-0 flex-1">{item.node}</div>
            </li>
          );
        })}
      </ol>
      {error && (
        <p role="alert" className="mt-2 text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
