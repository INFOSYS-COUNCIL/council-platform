"use client";

import {
  Fragment,
  startTransition,
  use,
  useActionState,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { initialActionState, type ActionState } from "@/lib/actions/result";
import { Button } from "./button";
import { ConfirmContext, Dialog } from "./dialog";
import { FormMessage, withToast } from "./form-message";
import { toast } from "./toaster";

// 칸별 오류가 필요 없는 짧은 폼(상태 변경, 삭제, 한두 칸 수정)에 쓴다.
// confirmMessage를 주면 되돌릴 수 없는 작업처럼 제출 전에 한 번 더 묻는다(기획서 부록 C.2).
// 브라우저 confirm 창은 막혀 있는 환경(앱 안 브라우저 등)이 있어 확인 창(Dialog)을 직접 띄운다.
// <form action>은 제출 뒤 입력을 항상 비우므로 직접 제출해, 실패하면 입력을 그대로 두고
// 성공했을 때만 비운다(부록 C.2 "실패하면 입력한 내용을 그대로 둔다").
// undo: 목록 줄(li·tr) 삭제에 쓴다. 줄을 먼저 치우고, 토스트가 떠 있는 동안 되돌릴 수 있으며, 그 뒤에 실제로 지운다
// closeOnSuccess: 창(dialog) 안의 폼이 저장되면 그 창을 닫는다
// floating: 긴 폼은 저장 버튼(과 결과 메시지)을 화면 오른쪽 아래에 띄워 어디서든 누르게 한다
export function ActionForm({
  action,
  submitLabel,
  pendingLabel = "처리 중…",
  variant,
  confirmMessage,
  className = "space-y-6",
  floating = false,
  closeOnSuccess = false,
  undo = false,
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
  undo?: boolean;
  children?: ReactNode;
}) {
  const [state, formAction, pending] = useActionState(
    withToast(action),
    initialActionState,
  );
  const formRef = useRef<HTMLFormElement>(null);
  const [asking, setAsking] = useState(false);
  const inConfirm = use(ConfirmContext);
  const [round, setRound] = useState(0);

  useEffect(() => {
    if (state.status !== "success") return;
    formRef.current?.reset();
    if (closeOnSuccess) formRef.current?.closest("dialog")?.close();
  }, [state, closeOnSuccess]);

  const submit = () => {
    const form = formRef.current!;
    const formData = new FormData(form);
    const row = undo ? form.closest("li, tr") : null;
    if (!row) return startTransition(() => formAction(formData));
    form.closest("dialog")?.close();
    row.toggleAttribute("data-gone", true);
    formData.set("stay", "1"); // 이미 다른 화면에 있을 수 있으므로 지운 뒤 목록으로 옮기지 않는다
    toast({
      message: "삭제했습니다.",
      onUndo: () => row.removeAttribute("data-gone"),
      onDone: () =>
        startTransition(async () => {
          const result = await action(initialActionState, formData).catch(
            () => ({
              status: "error" as const,
              message: "삭제하지 못했습니다. 다시 시도해 주세요.",
            }),
          );
          if (result.status !== "error") return;
          row.removeAttribute("data-gone");
          toast({ message: result.message, tone: "error" });
        }),
    });
  };

  return (
    <form
      ref={formRef}
      className={className}
      // reset()은 입력칸 컴포넌트가 쥔 값(종일 여부, 날짜)을 못 비우므로 새로 그린다
      onReset={closeOnSuccess ? () => setRound((n) => n + 1) : undefined}
      onSubmit={(e) => {
        e.preventDefault();
        if (confirmMessage && !inConfirm) return setAsking(true);
        submit();
      }}
    >
      <Fragment key={round}>{children}</Fragment>
      <Footer floating={floating}>
        <div className="flex flex-wrap gap-2">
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
          {inConfirm && (
            <Button
              variant="secondary"
              onClick={(e) => e.currentTarget.closest("dialog")?.close()}
            >
              취소
            </Button>
          )}
        </div>
        {floating && <FormMessage state={state} />}
      </Footer>
      {asking && (
        <Dialog
          kind="confirm"
          autoOpen
          title={`${submitLabel}할까요?`.replace(/(하기|할까요\?)할까요\?$/, "할까요?")}
          onClose={() => setAsking(false)}
        >
          <p className="text-sm">{confirmMessage}</p>
          <div className="flex flex-wrap gap-2">
            <Button
              icon="check"
              autoFocus
              onClick={(e) => {
                e.currentTarget.closest("dialog")?.close();
                submit();
              }}
            >
              {submitLabel}
            </Button>
            <Button
              variant="secondary"
              onClick={(e) => e.currentTarget.closest("dialog")?.close()}
            >
              취소
            </Button>
          </div>
        </Dialog>
      )}
      {!floating && <FormMessage state={state} />}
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
    <div className="fixed right-4 bottom-[calc(1rem+env(safe-area-inset-bottom))] z-30 flex max-w-[calc(100vw-2rem)] flex-col items-end gap-2 sm:right-6 sm:bottom-6 [&_button]:shadow-lg">
      {children}
    </div>
  );
}
