"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Icon, type IconName } from "./icon";

// 만든 항목(바로가기·템플릿·부서·일정 등) 옆의 ⋯ "관리" 버튼.
// 누르면 버튼 바로 옆에 작은 메뉴가 뜨고, 할 일(수정·삭제 등)을 고르면 그 폼이 창으로 열린다.
// 메뉴는 화면 기준(fixed)으로 띄워 가로 스크롤 표 등에 잘리지 않게 한다. 바깥 클릭·Esc·스크롤로 닫힌다.
// 폼은 서버 페이지에서 만들어 content로 넘긴다(ActionForm 등).
// wide: 칸이 많은 수정 폼은 대화상자를 넓게 연다
export type ManageItem = {
  key: string;
  label: string;
  danger?: boolean;
  wide?: boolean;
  icon?: IconName;
  disabled?: boolean;
} & (
  | { content: ReactNode; onSelect?: never }
  | { onSelect: () => void; content?: never }
);

const MENU_WIDTH = 176; // w-44

export function ManageMenu({
  title,
  subtitle,
  items,
  label,
  icon,
}: {
  title: string;
  subtitle?: string;
  items: ManageItem[];
  label?: string;
  icon?: IconName;
}) {
  const id = useId();
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLUListElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [menuAt, setMenuAt] = useState<{
    top?: number;
    bottom?: number;
    left: number;
  } | null>(null);
  const current = items.find((item) => item.key === selected);

  useEffect(() => {
    if (!menuAt) return;
    menuRef.current
      ?.querySelector<HTMLButtonElement>("button:not(:disabled)")
      ?.focus({ preventScroll: true });
    const close = () => setMenuAt(null);
    const onPointer = (e: PointerEvent) => {
      const target = e.target as Node;
      if (
        !menuRef.current?.contains(target) &&
        !buttonRef.current?.contains(target)
      )
        close();
    };
    document.addEventListener("pointerdown", onPointer);
    window.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("resize", close);
    };
  }, [menuAt]);

  // 보관하기처럼 처리되면 그 항목이 없어지는 경우, 빈 창이 남지 않게 닫는다
  const gone = selected !== null && !current;
  useEffect(() => {
    if (gone) dialogRef.current?.close();
  }, [gone]);

  if (items.length === 0) return null;

  const openDialog = (key: string) => {
    const item = items.find((item) => item.key === key);
    if (!item || item.disabled) return;
    setMenuAt(null);
    if (item.onSelect) {
      item.onSelect();
      buttonRef.current?.focus({ preventScroll: true });
      return;
    }
    setSelected(key);
    dialogRef.current?.showModal();
  };

  const toggleMenu = () => {
    if (items.length === 1) return openDialog(items[0].key);
    if (menuAt) return setMenuAt(null);
    const r = buttonRef.current!.getBoundingClientRect();
    // 버튼 오른쪽 끝에 맞추되 화면 밖으로 나가지 않게, 아래 공간이 모자라면 위로 연다
    const left = Math.max(
      8,
      Math.min(r.right - MENU_WIDTH, window.innerWidth - MENU_WIDTH - 8),
    );
    const below = window.innerHeight - r.bottom > items.length * 40 + 16;
    setMenuAt(
      below
        ? { top: r.bottom + 4, left }
        : { bottom: window.innerHeight - r.top + 4, left },
    );
  };

  const moveFocus = (step: number) => {
    const buttons = [
      ...(menuRef.current?.querySelectorAll<HTMLButtonElement>(
        "button:not(:disabled)",
      ) ?? []),
    ];
    const i = buttons.indexOf(document.activeElement as HTMLButtonElement);
    buttons[(i + step + buttons.length) % buttons.length]?.focus({ preventScroll: true });
  };

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        onClick={toggleMenu}
        aria-haspopup={
          items.length === 1 && !items[0].onSelect ? "dialog" : "menu"
        }
        aria-expanded={items.length === 1 ? undefined : menuAt !== null}
        aria-controls={menuAt ? `${id}-menu` : undefined}
        aria-label={label ?? `${subtitle ?? title} 관리`}
        title={label ?? "관리"}
        className="text-action inline-flex min-h-11 shrink-0 items-center justify-center gap-2 px-3 text-sm font-semibold text-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        {icon ? <Icon name={icon} /> : <span aria-hidden="true">⋯</span>}
        {label && (
          <>
            {label}
            <span aria-hidden="true">⌄</span>
          </>
        )}
      </button>

      {menuAt && (
        <ul
          ref={menuRef}
          id={`${id}-menu`}
          role="menu"
          aria-label={`${subtitle ?? title} 관리`}
          style={{ position: "fixed", ...menuAt, width: MENU_WIDTH }}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              setMenuAt(null);
              buttonRef.current?.focus({ preventScroll: true });
            } else if (e.key === "ArrowDown") {
              e.preventDefault();
              moveFocus(1);
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              moveFocus(-1);
            } else if (e.key === "Tab") {
              setMenuAt(null);
            }
          }}
          className="z-50 rounded-lg border border-zinc-200 bg-surface p-1 shadow-lg dark:border-zinc-700"
        >
          {items.map((item) => (
            <li key={item.key} role="none">
              <button
                type="button"
                role="menuitem"
                disabled={item.disabled}
                onClick={() => openDialog(item.key)}
                className={`text-action flex min-h-11 w-full items-center gap-2 px-3 py-2 text-left text-sm disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-accent ${
                  item.danger ? "text-danger" : "text-muted"
                }`}
              >
                {item.icon && <Icon name={item.icon} />}
                {item.label}
              </button>
            </li>
          ))}
        </ul>
      )}

      <dialog
        ref={dialogRef}
        aria-labelledby={`${id}-title`}
        onClose={() => buttonRef.current?.focus({ preventScroll: true })}
        className={`m-auto ${current?.wide ? "w-[min(52rem,calc(100vw-2rem))]" : "w-[min(30rem,calc(100vw-2rem))]"} rounded-xl border border-zinc-200 bg-surface p-5 text-foreground shadow-xl backdrop:bg-zinc-950/40 dark:border-zinc-800`}
      >
        <div className="mb-4 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 id={`${id}-title`} className="text-base font-semibold">
              {current?.label ?? title}
            </h2>
            {subtitle && (
              <p className="break-all text-sm text-zinc-600 dark:text-zinc-400">
                {subtitle}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => dialogRef.current?.close()}
            aria-label="닫기"
            className="text-action grid size-8 shrink-0 place-items-center rounded-md hover:bg-zinc-100 focus-visible:outline-2 focus-visible:outline-accent dark:hover:bg-zinc-800"
          >
            <span aria-hidden="true">✕</span>
          </button>
        </div>
        {current?.content}
      </dialog>
    </>
  );
}
