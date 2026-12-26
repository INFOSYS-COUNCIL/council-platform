"use client";

import { useRef, type ReactNode } from "react";
import { Button } from "./button";
import { Dialog, type DialogKind } from "./dialog";
import type { IconName } from "./icon";

// 상세 화면의 "+ 추가"·"수정" 같은 작은 버튼. 누르면 내용을 창으로 연다.
// 화면에는 내용만 두고, 입력 폼은 필요할 때만 꺼내 쓰게 한다. 창 모양은 dialog.tsx의 kind를 따른다.
export function DialogButton({
  label,
  title,
  variant,
  kind,
  icon,
  children,
}: {
  label: string;
  title?: string;
  variant?: "primary" | "secondary";
  kind?: DialogKind;
  icon?: IconName;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const text = label.replace(/^\+\s*/, "");
  const plus = label.startsWith("+") || icon === "plus";
  return (
    <>
      <Button
        variant={variant ?? (plus ? "primary" : "secondary")}
        icon={icon ?? (plus ? "plus" : undefined)}
        className={plus ? "plus-button" : ""}
        aria-haspopup="dialog"
        onClick={() => ref.current?.showModal()}
      >
        {plus ? <span>{text}</span> : text}
      </Button>
      <Dialog ref={ref} kind={kind} title={title ?? text}>
        {children}
      </Dialog>
    </>
  );
}
