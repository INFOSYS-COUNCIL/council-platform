"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { Icon } from "./icon";

const CLIPPED = ".truncate, .line-clamp-2";
const TARGET = `[data-tip], [data-cursor], ${CLIPPED}`;

const clippedText = (el: HTMLElement) =>
  el.matches(CLIPPED) &&
  (el.scrollWidth > el.clientWidth || el.scrollHeight > el.clientHeight + 1)
    ? el.textContent
    : null;

// 화면 전체에 한 번만 두는 손맛 담당. 요소에는 표시(data-*)만 붙이면 된다.
//   data-tip      툴팁: 아이콘만 있는 버튼의 이름(올리거나 키보드로 옮기면 뜬다). data-tip-side="right"
//   말줄임      잘려 보이는 글(truncate·line-clamp-2)은 올리면 전체를 툴팁으로 보여 준다
//   data-cursor   커서 옆에 "크게 보기"처럼 누르면 생길 일을 붙여 다닌다(마우스만)
//   data-magnetic 마우스가 다가오면 버튼이 살짝 끌려온다(마우스만, 큰 행동 버튼에만)
// 누른 자리(--press-x/y)는 창이 그 자리에서 커지며 열리는 데 쓴다(globals.css .sheet)
export function Interactions() {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const tip = ref.current!;
    const root = document.documentElement;
    const still = matchMedia("(prefers-reduced-motion: reduce)");
    let timer: ReturnType<typeof setTimeout>;
    let owner: HTMLElement | null = null;
    let pulled: HTMLElement | null = null;

    const hide = () => {
      clearTimeout(timer);
      owner = null;
      if (tip.matches(":popover-open")) tip.hidePopover();
    };
    const place = (x: number, y: number) => {
      const { width, height } = tip.getBoundingClientRect();
      tip.style.left = `${Math.max(8, Math.min(x, innerWidth - width - 8))}px`;
      tip.style.top = `${Math.max(8, Math.min(y, innerHeight - height - 8))}px`;
    };
    const show = (el: HTMLElement, x?: number, y?: number) => {
      tip.textContent = el.dataset.tip ?? el.dataset.cursor ?? clippedText(el);
      if (!tip.matches(":popover-open")) tip.showPopover();
      if (x !== undefined && y !== undefined) return place(x + 16, y + 16);
      const r = el.getBoundingClientRect();
      const t = tip.getBoundingClientRect();
      if (el.dataset.tipSide === "right")
        return place(r.right + 8, r.top + (r.height - t.height) / 2);
      const above = r.top - t.height - 8;
      place(
        r.left + (r.width - t.width) / 2,
        above > 8 ? above : r.bottom + 8,
      );
    };

    const over = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      const el = (e.target as Element).closest<HTMLElement>(TARGET);
      if (el === owner) return;
      hide();
      if (!el || !(el.dataset.tip ?? el.dataset.cursor ?? clippedText(el))) return;
      owner = el;
      if (!el.dataset.cursor) timer = setTimeout(() => show(el), 250);
      else show(el, e.clientX, e.clientY);
    };
    const focus = (e: FocusEvent) => {
      const el = (e.target as Element).closest<HTMLElement>("[data-tip]");
      hide();
      if (!el?.dataset.tip || !el.matches(":focus-visible")) return;
      owner = el;
      show(el);
    };
    const move = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      if (owner?.dataset.cursor) place(e.clientX + 16, e.clientY + 16);
      const el = (e.target as Element).closest?.<HTMLElement>(
        "[data-magnetic]",
      );
      if (pulled && pulled !== el) pulled.style.translate = "";
      pulled = el ?? null;
      if (!el || still.matches) return;
      const r = el.getBoundingClientRect();
      const pull = (d: number, size: number) =>
        Math.max(-8, Math.min(8, (d / size) * 16));
      el.style.translate = `${pull(e.clientX - r.left - r.width / 2, r.width)}px ${pull(e.clientY - r.top - r.height / 2, r.height)}px`;
    };
    const press = (e: PointerEvent) => {
      hide();
      root.style.setProperty("--press-x", `${e.clientX}px`);
      root.style.setProperty("--press-y", `${e.clientY}px`);
    };
    const key = () => {
      hide();
      root.style.removeProperty("--press-x");
      root.style.removeProperty("--press-y");
    };

    document.addEventListener("pointerover", over);
    document.addEventListener("pointermove", move, { passive: true });
    document.addEventListener("focusin", focus);
    document.addEventListener("focusout", hide);
    document.addEventListener("pointerdown", press, true);
    document.addEventListener("keydown", key, true);
    window.addEventListener("scroll", hide, true);
    return () => {
      hide();
      document.removeEventListener("pointerover", over);
      document.removeEventListener("pointermove", move);
      document.removeEventListener("focusin", focus);
      document.removeEventListener("focusout", hide);
      document.removeEventListener("pointerdown", press, true);
      document.removeEventListener("keydown", key, true);
      window.removeEventListener("scroll", hide, true);
    };
  }, []);

  return (
    <>
      <div ref={ref} popover="manual" aria-hidden="true" className="tip" />
      <OfflineBanner />
    </>
  );
}

function subscribe(onChange: () => void) {
  window.addEventListener("online", onChange);
  window.addEventListener("offline", onChange);
  return () => {
    window.removeEventListener("online", onChange);
    window.removeEventListener("offline", onChange);
  };
}

// 배너: 인터넷이 끊겨 있는 동안 맨 위에 남는다
function OfflineBanner() {
  const online = useSyncExternalStore(
    subscribe,
    () => navigator.onLine,
    () => true,
  );
  if (online) return null;
  return (
    <div
      role="alert"
      className="fixed inset-x-0 top-0 z-50 flex min-h-12 items-center gap-2 bg-amber-50 px-4 py-2 text-sm font-medium text-amber-900 dark:bg-amber-950 dark:text-amber-200"
    >
      <Icon name="alert" />
      인터넷 연결이 끊겼습니다. 다시 연결될 때까지 저장되지 않습니다.
    </div>
  );
}
