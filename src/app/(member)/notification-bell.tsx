"use client";

import { TabBar } from "@/components/ui/tab-bar";
import { Icon } from "@/components/ui/icon";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState, useTransition } from "react";
import type { NotificationItem } from "@/app/api/notifications/route";
import { FOCUS_RING } from "@/components/ui/link-button";
import { deleteNotifications, markNotificationsRead } from "./notification-actions";

// 학생회 화면과 학생 화면의 알림 버튼. 알림 하나를 열면 그 알림만, "모두 읽음"은 전부 읽음으로 바꾼다. X는 그 알림만, "읽은 알림 삭제"는 읽은 것만 지운다.
// 레이아웃은 화면을 옮겨도 다시 그려지지 않으므로 주소가 바뀔 때마다 새로 불러온다.
// 창은 popover라 화면의 다른 요소에 가리지 않고, 바깥 클릭·Esc로 닫힌다.
export function NotificationBell({
  panelClassName,
}: {
  panelClassName: string;
}) {
  const id = useId();
  const pathname = usePathname();
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [unread, setUnread] = useState(0);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [message, setMessage] = useState("");
  const [failed, setFailed] = useState(false);
  const [reloads, setReloads] = useState(0);
  const [pending, startTransition] = useTransition();
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let stale = false;
    fetch("/api/notifications")
      .then((res) => (res.ok ? res.json() : Promise.reject()))
      .then((data) => {
        if (stale) return;
        setItems(data.items);
        setUnread(data.unread);
        setFailed(false);
      })
      .catch(() => {
        if (!stale) setFailed(true);
      });
    return () => {
      stale = true;
    };
  }, [pathname, reloads]);

  const reload = () => setReloads((n) => n + 1);
  const visibleItems = unreadOnly ? items.filter((item) => item.unread) : items;
  const run = (action: typeof markNotificationsRead, id?: string) =>
    startTransition(async () => {
      const result = await action(id);
      reload();
      if (result.status !== "idle") setMessage(result.message);
    });
  const openItem = (item: NotificationItem) => {
    panelRef.current?.hidePopover();
    if (item.unread) void markNotificationsRead(item.id).then(reload);
  };

  return (
    <div className="shrink-0">
      <button
        type="button"
        data-tip="알림"
        popoverTarget={`${id}-list`}
        className={`text-action text-action-secondary ${`relative inline-flex size-12 items-center justify-center rounded-lg border border-zinc-200 bg-surface shadow-xs hover:border-accent dark:border-zinc-800 ${FOCUS_RING}`}`}
      >
        <Icon name="bell" />
        <span className="sr-only">
          알림{unread > 0 ? ` (읽지 않은 알림 ${unread}개)` : ""}
        </span>
        {unread > 0 && (
          <span
            aria-hidden="true"
            className="absolute -top-1 -right-1 min-w-5 rounded-full bg-danger px-1 text-center text-xs leading-5 font-semibold text-surface tabular-nums"
          >
            {unread > 99 ? "99+" : unread}
          </span>
        )}
      </button>
      <div
        ref={panelRef}
        id={`${id}-list`}
        popover="auto"
        className={`fixed top-16 right-4 w-96 max-w-[calc(100vw-2rem)] menu-pop overflow-hidden ${panelClassName}`}
      >
        <div className="flex items-center justify-between border-b border-zinc-200 px-4 py-4 dark:border-zinc-800">
          <p className="text-sm font-semibold">
            알림 <span className="text-muted">{unread}</span>
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              aria-busy={pending} disabled={pending || items.every((n) => n.unread)}
              onClick={() => run(deleteNotifications)}
              className={`text-action ${`min-h-12 rounded-md px-2 text-xs font-medium text-muted disabled:opacity-50 ${FOCUS_RING}`}`}
            >
              읽은 알림 삭제
            </button>
            <button
              type="button"
              aria-busy={pending} disabled={pending || unread === 0}
              onClick={() => run(markNotificationsRead)}
              className={`text-action ${`min-h-12 rounded-md px-2 text-xs font-medium text-accent disabled:opacity-50 ${FOCUS_RING}`}`}
            >
              모두 읽음
            </button>
          </div>
        </div>
        <TabBar
          label="알림 보기"
          role="group"
          className="flex gap-6 px-4 pt-2"
        >
          {[false, true].map((only) => (
            <button
              key={String(only)}
              type="button"
              aria-pressed={unreadOnly === only}
              onClick={() => setUnreadOnly(only)}
              className={`text-action ${`text-tab min-h-12 text-sm font-medium ${FOCUS_RING} ${unreadOnly === only ? "" : "text-muted"}`}`}
            >
              {only ? "안 읽음" : "전체"}
            </button>
          ))}
        </TabBar>
        {failed && (
          <p role="alert" className="px-4 py-2 text-xs text-danger">
            알림을 불러오지 못했습니다. 새로고침해 주세요.
          </p>
        )}
        {message && (
          <p role="status" className="px-4 py-2 text-xs text-muted">
            {message}
          </p>
        )}
        {visibleItems.length === 0 ? (
          <p className="px-4 py-6 text-center text-sm text-muted">
            {unreadOnly ? "읽지 않은 알림이 없습니다." : "알림이 없습니다."}
          </p>
        ) : (
          <ul className="max-h-96 space-y-2 overflow-y-auto p-2">
            {visibleItems.map((n) => {
              const body = (
                <>
                  <span className="flex items-start gap-2 text-sm">
                    {n.unread && (
                      <span
                        aria-label="새 알림"
                        className="mt-2 size-2 shrink-0 rounded-full bg-accent"
                      />
                    )}
                    <span
                      className={n.unread ? "font-semibold" : ""}
                    >
                      {n.text}
                    </span>
                  </span>
                  <span className="mt-0 block text-xs text-zinc-600 dark:text-zinc-400">
                    {n.when}
                  </span>
                </>
              );
              return (
                <li key={n.id} className="flex items-start">
                  {n.href ? (
                    <Link
                      href={n.href}
                      onClick={() => openItem(n)}
                      className={`block min-w-0 flex-1 rounded-lg px-2 py-2 hover:bg-zinc-100 dark:hover:bg-zinc-800 ${FOCUS_RING}`}
                    >
                      {body}
                    </Link>
                  ) : (
                    <div className="min-w-0 flex-1 px-2 py-2">{body}</div>
                  )}
                  <button
                    type="button"
                    aria-label={`알림 삭제: ${n.text}`}
                    disabled={pending}
                    onClick={() => run(deleteNotifications, n.id)}
                    className={`inline-flex size-12 shrink-0 items-center justify-center rounded-lg text-muted hover:bg-zinc-100 disabled:opacity-50 dark:hover:bg-zinc-800 ${FOCUS_RING}`}
                  >
                    <Icon name="close" />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
