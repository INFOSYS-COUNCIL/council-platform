"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";

// 화면을 옮기면 탭 줄이 새로 그려지므로, 밑줄이 있던 자리를 기억해 거기서부터 미끄러지게 한다
const last = new Map<string, { left: number; width: number }>();

// 탭 줄. 지금 탭(aria-current·aria-pressed) 아래 밑줄이 있고, 다른 탭을 누르면 곧바로 따라간다.
export function TabBar({
  label,
  className = "flex flex-wrap gap-6",
  role = "navigation",
  children,
}: {
  label: string;
  className?: string;
  role?: "navigation" | "group";
  children: ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null);
  const line = useRef<HTMLSpanElement>(null);

  const slide = (tab: HTMLElement | null, animate = true) => {
    if (!line.current) return;
    if (!tab) return void (line.current.style.width = "0");
    const at = { left: tab.offsetLeft, width: tab.offsetWidth };
    const from = last.get(label);
    if (animate && from && !line.current.style.width) {
      line.current.style.transition = "none";
      line.current.style.left = `${from.left}px`;
      line.current.style.width = `${from.width}px`;
      void line.current.offsetWidth; // 시작 자리를 먼저 그린다
    }
    line.current.style.transition = animate ? "" : "none";
    line.current.style.top = `${tab.offsetTop + tab.offsetHeight - 2}px`;
    line.current.style.left = `${at.left}px`;
    line.current.style.width = `${at.width}px`;
    last.set(label, at);
  };
  const current = () =>
    box.current?.querySelector<HTMLElement>(
      '[aria-current="page"], [aria-pressed="true"]',
    ) ?? null;

  useLayoutEffect(() => slide(current()));
  useLayoutEffect(() => {
    const watch = new ResizeObserver(() => slide(current(), false));
    watch.observe(box.current!);
    return () => watch.disconnect();
  });

  return (
    <div
      ref={box}
      role={role}
      aria-label={label}
      onClick={(e) => {
        const tab = (e.target as Element).closest<HTMLElement>("a, button");
        if (tab && !e.metaKey && !e.ctrlKey && !e.shiftKey) slide(tab);
      }}
      className={`relative ${className}`}
    >
      {children}
      <span ref={line} aria-hidden="true" className="tab-line" />
    </div>
  );
}
