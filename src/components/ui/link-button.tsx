import Link from "next/link";
import type { ComponentProps } from "react";
import { Icon, type IconName } from "./icon";

export const FOCUS_RING =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";

// 버튼처럼 보이는 링크. <button> 안에 링크를 넣지 않도록 따로 둔다(접근성).
export function LinkButton({
  className = "",
  icon,
  children,
  ...props
}: ComponentProps<typeof Link> & { icon?: IconName }) {
  const leadingIcon =
    icon ??
    (props.href === "/suggestions/new"
      ? "external"
      : typeof props.href === "string" && /\/new(?:\?|$)/.test(props.href)
        ? "plus"
        : "arrow-right");
  const text =
    typeof children === "string" ? children.replace(/^\+\s*/, "") : children;
  return (
    <Link
      className={`text-action text-action-primary ${leadingIcon === "plus" ? "plus-button" : ""} inline-flex min-h-12 items-center justify-center gap-2 px-4 py-2 ${FOCUS_RING} ${className}`}
      {...props}
    >
      {leadingIcon !== "external" && <Icon name={leadingIcon} />}
      {leadingIcon === "plus" ? (
        <span>{text}</span>
      ) : (
        text
      )}
      {leadingIcon === "external" && <Icon name="external" />}
    </Link>
  );
}

// 테두리 버튼처럼 보이는 링크(돌아가기·보조 이동). 주된 동작은 LinkButton을 쓴다.
export function SecondaryLinkButton({
  className = "",
  icon,
  children,
  ...props
}: ComponentProps<typeof Link> & { icon?: IconName }) {
  return (
    <Link
      className={`text-action text-action-secondary inline-flex min-h-12 items-center justify-center gap-2 px-4 py-2 text-sm font-semibold text-muted ${FOCUS_RING} ${className}`}
      {...props}
    >
      {icon && <Icon name={icon} />}
      {children}
    </Link>
  );
}
