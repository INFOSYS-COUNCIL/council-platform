"use client";

import {
  createContext,
  useEffect,
  useId,
  useRef,
  type PointerEvent,
  type ReactNode,
  type RefObject,
} from "react";
import { Icon } from "./icon";

// 화면을 덮는 창은 모두 이 부품 하나로 만든다. 하는 일에 따라 모양을 고른다.
//   modal·wide  입력하고 저장하는 폼. 넓은 화면은 가운데, 폰은 아래에서 올라오는 바텀시트
//   dialog      읽거나 고르기만 하는 작은 창(색 기준, 다운로드). 바깥을 눌러도 닫힌다
//   confirm     "정말 할까요?"만 묻는 창. 닫기(X) 없이 버튼 두 개로 답한다
//   drawer      목록을 보면서 여는 상세. 넓은 화면은 오른쪽 서랍, 폰은 바텀시트
// 창을 덮지 않는 것: 메뉴는 팝오버(manage-menu), 결과는 토스트(toaster), 계속 알려야 하는 것은 배너(alert), 아이콘 이름은 툴팁(interactions)
export type DialogKind = "modal" | "wide" | "dialog" | "confirm" | "drawer";

// 확인 창 안의 폼(ActionForm)이 이미 확인 창 안임을 알고 다시 묻지 않게 한다
export const ConfirmContext = createContext(false);

export function Dialog({
  ref,
  kind = "modal",
  title,
  subtitle,
  autoOpen = false,
  onClose,
  children,
}: {
  ref?: RefObject<HTMLDialogElement | null>;
  kind?: DialogKind;
  title: string;
  subtitle?: ReactNode;
  // 필요할 때만 그리는 창: 그려지면 바로 열고, 닫히면 onClose로 치운다
  autoOpen?: boolean;
  onClose?: () => void;
  children?: ReactNode;
}) {
  const id = useId();
  const own = useRef<HTMLDialogElement>(null);
  const box = ref ?? own;
  const dragFrom = useRef<number | null>(null);
  const confirm = kind === "confirm";
  const sheet = kind === "modal" || kind === "wide" || kind === "drawer";

  useEffect(() => {
    if (autoOpen && !box.current?.open) box.current?.showModal();
  }, [autoOpen, box]);

  // 바텀시트 끌기(폰). 아래로는 손가락을 따라가고, 위로는 고무줄처럼 조금만 늘어난다
  const drag = (e: PointerEvent) => {
    if (dragFrom.current === null || !box.current) return;
    const dy = e.clientY - dragFrom.current;
    box.current.style.translate = `0 ${dy > 0 ? dy : -48 * (1 - 1 / (1 - dy / 96))}px`;
  };
  const release = (e: PointerEvent) => {
    if (dragFrom.current === null || !box.current) return;
    const dy = e.clientY - dragFrom.current;
    dragFrom.current = null;
    box.current.style.transition = "";
    box.current.style.translate = "";
    if (dy > 96 && e.type === "pointerup") box.current.close();
  };

  return (
    <dialog
      ref={box}
      role={confirm ? "alertdialog" : undefined}
      aria-labelledby={`${id}-title`}
      data-kind={kind}
      onClose={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
      onClick={(e) => {
        if (
          e.target === e.currentTarget &&
          (autoOpen || kind === "dialog" || kind === "drawer")
        )
          e.currentTarget.close();
      }}
      className="sheet text-left whitespace-normal"
    >
      <div className="sheet-in">
        <div
          className={`flex shrink-0 items-start justify-between gap-4 p-6 ${confirm ? "pb-2" : "pb-4"} ${sheet ? "max-sm:touch-none" : ""}`}
          onPointerDown={(e) => {
            if (
              !sheet ||
              window.innerWidth >= 640 ||
              (e.target as Element).closest("button")
            )
              return;
            dragFrom.current = e.clientY;
            e.currentTarget.setPointerCapture(e.pointerId);
            if (box.current) box.current.style.transition = "none";
          }}
          onPointerMove={drag}
          onPointerUp={release}
          onPointerCancel={release}
        >
          {sheet && (
            <span
              aria-hidden="true"
              className="absolute top-2 left-1/2 h-1 w-10 -translate-x-1/2 rounded-full bg-zinc-300 sm:hidden dark:bg-zinc-700"
            />
          )}
          <div className="min-w-0">
            <h2 id={`${id}-title`} className="line-clamp-2 text-lg font-semibold">
              {title}
            </h2>
            {subtitle && (
              <p className="truncate text-sm text-muted">{subtitle}</p>
            )}
          </div>
          {!confirm && (
            <button
              type="button"
              onClick={() => box.current?.close()}
              aria-label="닫기"
              className="text-action -mt-2 -mr-2 grid size-12 shrink-0 place-items-center text-muted focus-visible:outline-2 focus-visible:outline-accent"
            >
              <Icon name="close" />
            </button>
          )}
        </div>
        <div className="min-h-0 space-y-6 overflow-y-auto px-6 pt-1 pb-6">
          <ConfirmContext value={confirm}>{children}</ConfirmContext>
        </div>
      </div>
    </dialog>
  );
}
