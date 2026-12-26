"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "./icon";

// 토스트: 저장·삭제가 끝났다고 잠깐 알리고 사라진다. 실패는 토스트로 띄우지 않고 그 폼 안에 남긴다(FormMessage).
type Toast = {
  message: string;
  tone?: "info" | "error";
  // 되돌리기: 사라지기 전에 누르면 onUndo, 그냥 사라지면 onDone
  onUndo?: () => void;
  onDone?: () => void;
};

const EVENT = "council-toast";

export function toast(detail: Toast) {
  window.dispatchEvent(new CustomEvent<Toast>(EVENT, { detail }));
}

export function Toaster() {
  const [items, setItems] = useState<(Toast & { id: number })[]>([]);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let id = 0;
    const add = (e: Event) =>
      setItems((list) => [
        ...list.slice(-2),
        { ...(e as CustomEvent<Toast>).detail, id: ++id },
      ]);
    window.addEventListener(EVENT, add);
    return () => window.removeEventListener(EVENT, add);
  }, []);

  // 뒤늦게 열린 창에 가리지 않게, 새 토스트가 올 때마다 맨 위로 다시 올린다
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    if (el.matches(":popover-open")) el.hidePopover();
    if (items.length) el.showPopover();
  }, [items]);

  return (
    <div
      ref={box}
      popover="manual"
      role="status"
      className="pointer-events-none fixed inset-x-0 top-auto bottom-[calc(5rem+env(safe-area-inset-bottom))] m-0 w-full max-w-none space-y-2 overflow-visible bg-transparent px-4 sm:bottom-6"
    >
      {items.map((item) => (
        <ToastCard
          key={item.id}
          item={item}
          onGone={() =>
            setItems((list) => list.filter((other) => other.id !== item.id))
          }
        />
      ))}
    </div>
  );
}

function ToastCard({ item, onGone }: { item: Toast; onGone: () => void }) {
  const [held, setHeld] = useState(false);
  const settled = useRef(false);
  const latest = useRef({ item, onGone });
  useEffect(() => {
    latest.current = { item, onGone };
  });
  const finish = (undo = false) => {
    if (settled.current) return;
    settled.current = true;
    const { item, onGone } = latest.current;
    (undo ? item.onUndo : item.onDone)?.();
    onGone();
  };
  const finishRef = useRef(finish);

  useEffect(() => {
    if (held) return;
    const timer = setTimeout(
      () => finishRef.current(),
      Math.max(5000, item.message.length * 120),
    );
    return () => clearTimeout(timer);
  }, [held, item]);
  // 탭을 닫거나 다른 앱으로 가면 기다리던 삭제를 바로 처리한다. 밀려난 토스트도 마찬가지다
  useEffect(() => {
    const finish = finishRef.current;
    const leave = () => {
      if (document.visibilityState === "hidden" && latest.current.item.onDone)
        finish();
    };
    document.addEventListener("visibilitychange", leave);
    return () => document.removeEventListener("visibilitychange", leave);
  }, []);

  return (
    <div
      onPointerEnter={() => setHeld(true)}
      onPointerLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={() => setHeld(false)}
      className="toast pointer-events-auto mx-auto flex min-h-16 w-fit max-w-full items-center gap-2 rounded-2xl bg-zinc-900 p-2 pl-4 text-sm font-medium text-white dark:bg-zinc-100 dark:text-zinc-900"
    >
      <Icon name={item.tone === "error" ? "alert" : "check"} />
      <span className="line-clamp-2 min-w-0 flex-1 pr-2">{item.message}</span>
      {item.onUndo && (
        <button
          type="button"
          onClick={() => finish(true)}
          className="inline-flex min-h-12 shrink-0 items-center gap-2 rounded-lg px-4 font-semibold underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-current"
        >
          <Icon name="undo" />
          되돌리기
        </button>
      )}
    </div>
  );
}
