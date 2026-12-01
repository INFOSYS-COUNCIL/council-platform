"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState, useTransition } from "react";
import { FOCUS_RING } from "@/components/ui/link-button";
import { markNotificationsRead } from "./actions";

export type NotificationItem = {
  id: string;
  text: string;
  href: string | null;
  when: string;
  unread: boolean;
};

// 대시보드 오른쪽 위 알림 버튼(3차 사용 피드백). 새 업무·새 건의 알림의 개수와 내용을 작은 창으로 보여 준다.
// 창을 열면 모두 읽음으로 표시한다. 바깥 클릭·Esc로 닫힌다.
export function NotificationBell({
  items,
  unreadCount,
}: {
  items: NotificationItem[];
  unreadCount: number;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [unread, setUnread] = useState(unreadCount);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [message, setMessage] = useState("");
  const [pending, startTransition] = useTransition();
  const boxRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      if (!boxRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const toggle = () => {
    setOpen((o) => !o);
  };
  const visibleItems = unreadOnly
    ? items.filter((item) => item.unread && unread > 0)
    : items;
  const markAll = () =>
    startTransition(async () => {
      const result = await markNotificationsRead();
      if (result.status === "success") setUnread(0);
      if (result.status !== "idle") setMessage(result.message);
    });

  return (
    <div ref={boxRef} className="relative">
      <button
        ref={buttonRef}
        type="button"
        onClick={toggle}
        aria-expanded={open}
        aria-controls={`${id}-list`}
        className={`text-action text-action-primary ${`relative inline-flex size-11 items-center justify-center rounded-lg border border-zinc-200 bg-surface shadow-xs hover:border-accent dark:border-zinc-800 ${FOCUS_RING}`}`}
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          className="size-5"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
          <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
        </svg>
        <span className="sr-only">
          알림{unread > 0 ? ` (읽지 않은 알림 ${unread}개)` : ""}
        </span>
        {unread > 0 && (
          <span
            aria-hidden="true"
            className="absolute -top-1 -right-1 min-w-5 rounded-full bg-red-600 px-1 text-center text-xs leading-5 font-semibold text-white tabular-nums"
          >
            {unread > 99 ? "99+" : unread}
          </span>
        )}
      </button>
      {open && (
        <div
          id={`${id}-list`}
          className="absolute top-full right-0 z-30 mt-2 w-96 max-w-[calc(100vw-2rem)] overflow-hidden rounded-xl border border-zinc-200 bg-surface shadow-xl dark:border-zinc-800"
        >
          <div className="flex items-center justify-between border-b border-zinc-200 px-4 py-3 dark:border-zinc-800">
            <p className="text-sm font-semibold">
              알림 <span className="text-muted">{unread}</span>
            </p>
            <button
              type="button"
              disabled={pending || unread === 0}
              onClick={markAll}
              className={`text-action ${`min-h-10 rounded-md px-2 text-xs font-medium text-accent disabled:opacity-50 ${FOCUS_RING}`}`}
            >
              {pending ? "처리 중…" : "모두 읽음"}
            </button>
          </div>
          <div
            className="flex gap-1 px-3 pt-3"
            role="group"
            aria-label="알림 보기"
          >
            {[false, true].map((only) => (
              <button
                key={String(only)}
                type="button"
                aria-pressed={unreadOnly === only}
                onClick={() => setUnreadOnly(only)}
                className={`text-action ${`min-h-10 rounded-md px-3 text-xs font-medium ${FOCUS_RING} ${unreadOnly === only ? "bg-accent-soft text-accent" : "text-muted hover:bg-zinc-100 dark:hover:bg-zinc-800"}`}`}
              >
                {only ? "안 읽음" : "전체"}
              </button>
            ))}
          </div>
          {message && (
            <p role="status" className="px-4 py-2 text-xs text-muted">
              {message}
            </p>
          )}
          {visibleItems.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm text-muted">
              {unreadOnly ? "읽지 않은 알림이 없습니다." : "알림이 없습니다."}
            </p>
          ) : (
            <ul className="max-h-96 space-y-1 overflow-y-auto p-2">
              {visibleItems.map((n) => {
                const body = (
                  <>
                    <span className="flex items-start gap-2 text-sm">
                      {n.unread && unread > 0 && (
                        <span
                          aria-label="새 알림"
                          className="mt-1.5 size-2 shrink-0 rounded-full bg-accent"
                        />
                      )}
                      <span
                        className={
                          n.unread && unread > 0 ? "font-semibold" : ""
                        }
                      >
                        {n.text}
                      </span>
                    </span>
                    <span className="mt-0.5 block text-xs text-zinc-600 dark:text-zinc-400">
                      {n.when}
                    </span>
                  </>
                );
                return (
                  <li key={n.id}>
                    {n.href ? (
                      <Link
                        href={n.href}
                        onClick={() => setOpen(false)}
                        className={`block rounded-lg px-2 py-2 hover:bg-zinc-100 dark:hover:bg-zinc-800 ${FOCUS_RING}`}
                      >
                        {body}
                      </Link>
                    ) : (
                      <div className="px-2 py-2">{body}</div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
