"use client";

import {
  useEffect,
  useRef,
  useState,
  useTransition,
  type ReactNode,
} from "react";
import type { ActionState } from "@/lib/actions/result";
import { Icon } from "./icon";

export type SortableItem = { id: string; label: string; node: ReactNode };

// 순서가 있는 목록. 줄 왼쪽 ≡ 손잡이를 끌거나(마우스·터치) 손잡이에서 ↑↓ 키로 옮긴다.
// 놓는 순간 onReorder(전체 id 순서)로 저장하고, 실패하면 원래 순서로 되돌린다.
// 끄는 중 포인터가 화면(또는 스크롤되는 상자) 위·아래 끝에 닿으면 그쪽으로 스크롤한다.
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
  // 끄는 중: 잡은 줄은 포인터를 따라가고(dy), 사이의 줄은 한 칸씩 비켜선다(to = 놓일 자리)
  const [drag, setDrag] = useState<{
    id: string;
    from: number;
    to: number;
    dy: number;
    span: number;
    dropping: boolean;
  } | null>(null);
  const start = useRef<{
    y: number;
    tops: number[];
    bottoms: number[];
    centers: number[];
    scroller: HTMLElement | null;
    scroll0: number;
  } | null>(null);
  const pointerY = useRef(0);
  // 놓은 직후 한 번은 애니메이션 없이 새 순서로 그린다(제자리 점프 방지)
  const [settling, setSettling] = useState(false);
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

  // 끄는 동안 위치: 포인터가 움직인 만큼 + 그동안 스크롤된 만큼
  const follow = () => {
    const st = start.current;
    if (!st) return;
    const dy = pointerY.current - st.y + (scrollTop(st.scroller) - st.scroll0);
    setDrag((d) => {
      if (!d || d.dropping) return d;
      // 잡은 줄 가운데가 다른 줄 가운데를 지나면 그 자리로
      const center = st.centers[d.from] + dy;
      const to = st.centers.filter((c, j) => j !== d.from && c < center).length;
      return { ...d, dy, to };
    });
  };
  const dragging = drag !== null && !drag.dropping;
  useEffect(() => {
    if (!dragging) return;
    let frame = 0;
    const tick = () => {
      const st = start.current;
      if (st) {
        const box = st.scroller?.getBoundingClientRect() ?? {
          top: 0,
          bottom: window.innerHeight,
        };
        const edge = 72;
        const y = pointerY.current;
        // 끝에 가까울수록 빠르게(한 프레임 최대 18px)
        const step =
          y < box.top + edge
            ? -Math.ceil(((box.top + edge - y) / edge) * 18)
            : y > box.bottom - edge
              ? Math.ceil(((y - box.bottom + edge) / edge) * 18)
              : 0;
        if (step) {
          const before = scrollTop(st.scroller);
          if (st.scroller) st.scroller.scrollTop += step;
          else window.scrollBy(0, step);
          if (scrollTop(st.scroller) !== before) follow();
        }
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [dragging]);

  const rows = () => [...(listRef.current?.children ?? [])] as HTMLElement[];
  // 잡은 줄 높이(+줄 사이 간격)만큼 사이 줄을 민다
  const shiftOf = (i: number) => {
    if (!drag || i === drag.from) return 0;
    const { span } = drag;
    if (drag.from < drag.to && i > drag.from && i <= drag.to) return -span;
    if (drag.to < drag.from && i >= drag.to && i < drag.from) return span;
    return 0;
  };
  const drop = () => {
    const st = start.current;
    if (!drag || !st || drag.dropping) return;
    const { id, from, to } = drag;
    // 잡은 줄이 제 자리로 미끄러져 들어간 뒤 순서를 바꾼다
    const target =
      to > from
        ? st.bottoms[to] - st.bottoms[from]
        : st.tops[to] - st.tops[from];
    setDrag({ ...drag, dy: target, dropping: true });
    setTimeout(() => {
      const next = moved(id, to);
      setSettling(true);
      setDrag(null);
      setOrder(next);
      requestAnimationFrame(() => setSettling(false));
      save(next);
    }, 180);
  };

  return (
    <div>
      <ol ref={listRef} className={className}>
        {shown.map((id, i) => {
          const item = byId.get(id)!;
          return (
            <li
              key={id}
              style={{
                // 끌지 않을 때는 transform을 두지 않는다: 있으면 줄 안의 fixed 메뉴(⋯)가 화면이 아니라 줄 기준으로 떠 엉뚱한 곳에 열린다
                transform: drag
                  ? `translateY(${drag.id === id ? drag.dy : shiftOf(i)}px)${drag.id === id && !drag.dropping ? " scale(1.01)" : ""}`
                  : undefined,
                transition:
                  settling || (drag?.id === id && !drag.dropping)
                    ? "none"
                    : "transform 180ms cubic-bezier(0.2, 0, 0, 1), box-shadow 180ms",
              }}
              className={`flex gap-2 ${itemClassName} ${drag?.id === id ? "relative z-10 rounded-lg bg-surface shadow-lg ring-1 ring-zinc-200 dark:ring-zinc-700" : ""}`}
            >
              {!disabled && (
                <button
                  type="button"
                  data-handle={id}
                  aria-label={`${item.label} 순서 바꾸기 (위아래 화살표 키)`}
                  className="grid size-9 shrink-0 cursor-grab touch-none place-items-center rounded-md text-zinc-500 hover:bg-zinc-100 focus-visible:outline-2 focus-visible:outline-accent active:cursor-grabbing dark:text-zinc-400 dark:hover:bg-zinc-800"
                  onPointerDown={(e) => {
                    if (drag) return;
                    e.currentTarget.setPointerCapture(e.pointerId);
                    const rects = rows().map((r) => r.getBoundingClientRect());
                    const scroller = scrollParent(listRef.current);
                    pointerY.current = e.clientY;
                    start.current = {
                      scroller,
                      scroll0: scrollTop(scroller),
                      y: e.clientY,
                      tops: rects.map((r) => r.top),
                      bottoms: rects.map((r) => r.bottom),
                      centers: rects.map((r) => r.top + r.height / 2),
                    };
                    const gap =
                      rects.length > 1 ? rects[1].top - rects[0].bottom : 0;
                    setDrag({
                      id,
                      from: i,
                      to: i,
                      dy: 0,
                      span: rects[i].height + gap,
                      dropping: false,
                    });
                  }}
                  onPointerMove={(e) => {
                    if (drag?.id !== id || drag.dropping) return;
                    pointerY.current = e.clientY;
                    follow();
                  }}
                  onPointerUp={() => {
                    if (drag?.id === id) drop();
                  }}
                  onPointerCancel={() => setDrag(null)}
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

// 목록을 감싼 것 중 실제로 세로 스크롤되는 상자. 없으면 null(창 전체가 스크롤된다)
function scrollParent(el: HTMLElement | null): HTMLElement | null {
  for (let p = el?.parentElement; p; p = p.parentElement) {
    const { overflowY } = getComputedStyle(p);
    if (/(auto|scroll)/.test(overflowY) && p.scrollHeight > p.clientHeight)
      return p;
  }
  return null;
}
const scrollTop = (el: HTMLElement | null) =>
  el ? el.scrollTop : window.scrollY;
