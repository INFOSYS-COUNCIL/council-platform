"use client";

import {
  Fragment,
  startTransition,
  useActionState,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { initialActionState, type ActionState } from "@/lib/actions/result";
import { Button } from "./button";
import { FormMessage } from "./form-message";

// 칸별 오류가 필요 없는 짧은 폼(상태 변경, 삭제, 한두 칸 수정)에 쓴다.
// confirmMessage를 주면 되돌릴 수 없는 작업처럼 제출 전에 한 번 더 묻는다(기획서 부록 C.2).
// 브라우저 confirm 창은 막혀 있는 환경(앱 안 브라우저 등)이 있어 폼 안에서 묻는다.
// <form action>은 제출 뒤 입력을 항상 비우므로 직접 제출해, 실패하면 입력을 그대로 두고
// 성공했을 때만 비운다(부록 C.2 "실패하면 입력한 내용을 그대로 둔다").
// closeOnSuccess: 창(dialog) 안의 폼이 저장되면 그 창을 닫는다
// floating: 긴 폼은 저장 버튼(과 결과 메시지)을 화면 오른쪽 아래에 띄워 어디서든 누르게 한다
export function ActionForm({
  action,
  submitLabel,
  pendingLabel = "처리 중…",
  variant,
  confirmMessage,
  className = "space-y-3",
  floating = false,
  closeOnSuccess = false,
  children,
}: {
  action: (prev: ActionState, formData: FormData) => Promise<ActionState>;
  submitLabel: string;
  pendingLabel?: string;
  variant?: "primary" | "secondary";
  confirmMessage?: string;
  className?: string;
  floating?: boolean;
  closeOnSuccess?: boolean;
  children?: ReactNode;
}) {
  const [state, formAction, pending] = useActionState(
    action,
    initialActionState,
  );
  const formRef = useRef<HTMLFormElement>(null);
  const [asking, setAsking] = useState(false);
  const [round, setRound] = useState(0);

  useEffect(() => {
    if (state.status !== "success") return;
    formRef.current?.reset();
    if (closeOnSuccess) formRef.current?.closest("dialog")?.close();
  }, [state, closeOnSuccess]);

  return (
    <form
      ref={formRef}
      className={className}
      // reset()은 입력칸 컴포넌트가 쥔 값(종일 여부, 날짜)을 못 비우므로 새로 그린다
      onReset={closeOnSuccess ? () => setRound((n) => n + 1) : undefined}
      onSubmit={(e) => {
        e.preventDefault();
        if (confirmMessage && !asking) return setAsking(true);
        setAsking(false);
        const formData = new FormData(e.currentTarget);
        startTransition(() => formAction(formData));
      }}
    >
      <Fragment key={round}>{children}</Fragment>
      {asking ? (
        <div
          role="alert"
          className="space-y-2 rounded-lg border border-zinc-200 bg-surface p-3 text-sm dark:border-zinc-800"
        >
          <p>{confirmMessage}</p>
          <div className="flex flex-wrap gap-2">
            <Button
              type="submit"
              icon="check"
              autoFocus
              disabled={pending}
              aria-busy={pending}
            >
              {pending ? pendingLabel : `네, ${submitLabel}`}
            </Button>
            <Button
              type="button"
              variant="secondary"
              onClick={() => setAsking(false)}
            >
              아니요
            </Button>
          </div>
        </div>
      ) : (
        <Footer floating={floating}>
          <Button
            type="submit"
            icon={
              submitLabel.includes("삭제")
                ? "trash"
                : submitLabel.includes("저장")
                  ? "save"
                  : /추가|만들기|등록/.test(submitLabel)
                    ? "plus"
                    : "check"
            }
            variant={variant}
            disabled={pending}
            aria-busy={pending}
          >
            {pending ? pendingLabel : submitLabel}
          </Button>
          {floating && <FormMessage state={state} />}
        </Footer>
      )}
      {/* 닫힌 창을 다시 열었을 때 지난 성공 문구가 남아 있지 않게 한다 */}
      {!(floating && !asking) &&
        !(closeOnSuccess && state.status === "success") && (
          <FormMessage state={state} />
        )}
    </form>
  );
}

function Footer({
  floating,
  children,
}: {
  floating: boolean;
  children: ReactNode;
}) {
  if (!floating) return children;
  return (
    <div className="fixed right-4 bottom-[calc(1rem+env(safe-area-inset-bottom))] z-30 flex max-w-[calc(100vw-2rem)] flex-col items-end gap-2 sm:right-6 sm:bottom-6 [&>button]:shadow-lg">
      {children}
    </div>
  );
}
