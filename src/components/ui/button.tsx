import type { ButtonHTMLAttributes } from "react";
import { Icon, type IconName } from "./icon";

const VARIANTS = {
  primary: "text-action-primary",
  secondary: "text-action-secondary",
} as const;

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: keyof typeof VARIANTS;
  icon?: IconName;
};

// focus 테두리와 비활성 표시를 모든 버튼에 똑같이 적용한다.
export function Button({
  variant = "primary",
  type = "button",
  className = "",
  icon,
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={`text-action inline-flex min-h-11 items-center justify-center gap-2 px-3 py-2 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:opacity-50 ${VARIANTS[variant]} ${className}`}
      {...props}
    >
      {icon && <Icon name={icon} />}
      {children}
    </button>
  );
}
