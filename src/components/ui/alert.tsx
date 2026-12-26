import type { ReactNode } from "react";
import { Icon } from "./icon";

const TONES = {
  error: "bg-danger-bg text-danger",
  warning:
    "bg-amber-50 text-amber-900 dark:bg-amber-950 dark:text-amber-200",
  info: "bg-accent-soft text-foreground",
} as const;

// 배너: 상황이 바뀔 때까지 화면에 남아 있어야 하는 안내.
// 오류는 스크린리더가 바로 읽도록 role="alert", 안내는 role="status"로 둔다.
export function Alert({
  tone = "error",
  children,
}: {
  tone?: keyof typeof TONES;
  children: ReactNode;
}) {
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={`flex items-start gap-2 rounded-xl p-4 text-sm ${TONES[tone]}`}
    >
      <Icon name={tone === "info" ? "info" : "alert"} />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
