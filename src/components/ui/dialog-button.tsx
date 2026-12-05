"use client";

import { useId, useRef, type ReactNode } from "react";
import { Button } from "./button";
import type { IconName } from "./icon";

// 상세 화면의 "+ 추가"·"수정" 같은 작은 버튼. 누르면 폼을 창(dialog)으로 연다.
// 화면에는 내용만 두고, 입력 폼은 필요할 때만 꺼내 쓰게 한다. Esc나 ✕로 닫는다.
export function DialogButton({
  label,
  title,
  variant,
  placement = "center",
  icon,
  children,
}: {
  label: string;
  title?: string;
  variant?: "primary" | "secondary";
  placement?: "center" | "side" | "wide";
  icon?: IconName;
  children: ReactNode;
}) {
  const id = useId();
  const ref = useRef<HTMLDialogElement>(null);
  return (
    <>
      <Button
        variant={
          variant ??
          (label.startsWith("+") || icon === "plus" ? "primary" : "secondary")
        }
        icon={icon ?? (label.startsWith("+") ? "plus" : undefined)}
        aria-haspopup="dialog"
        onClick={() => ref.current?.showModal()}
      >
        {label.replace(/^\+\s*/, "")}
      </Button>
      <dialog
        ref={ref}
        aria-labelledby={`${id}-title`}
        className={
          placement === "side"
            ? "detail-drawer"
            : `m-auto max-h-[85dvh] ${placement === "wide" ? "w-[min(64rem,calc(100vw-2rem))]" : "w-[min(32rem,calc(100vw-2rem))]"} overflow-y-auto rounded-xl border border-zinc-200 bg-surface p-5 text-foreground shadow-xl backdrop:bg-zinc-950/40 dark:border-zinc-800`
        }
      >
        <div
          className={
            placement === "side"
              ? "sticky top-0 z-10 flex items-start justify-between gap-3 border-b border-zinc-200 bg-surface p-5 dark:border-zinc-800"
              : "mb-4 flex items-start justify-between gap-3"
          }
        >
          <h2 id={`${id}-title`} className="text-base font-semibold">
            {title ?? label.replace(/^\+\s*/, "")}
          </h2>
          <button
            type="button"
            onClick={() => ref.current?.close()}
            aria-label="닫기"
            className="text-action grid size-11 shrink-0 place-items-center text-muted focus-visible:outline-2 focus-visible:outline-accent"
          >
            <span aria-hidden="true">✕</span>
          </button>
        </div>
        <div
          className={placement === "side" ? "space-y-5 p-5 sm:p-6" : undefined}
        >
          {children}
        </div>
      </dialog>
    </>
  );
}
