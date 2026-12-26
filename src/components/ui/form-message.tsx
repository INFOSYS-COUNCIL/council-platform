"use client";

import { useEffect } from "react";
import type { ActionState } from "@/lib/actions/result";
import { Alert } from "./alert";
import { toast } from "./toaster";

const told = new WeakSet<ActionState>();

// 성공은 한 번만 토스트로 알린다(같은 결과가 다시 그려져도 또 띄우지 않는다)
function toastSuccess(state: ActionState) {
  if (state.status !== "success" || told.has(state)) return;
  told.add(state);
  toast({ message: state.message });
}

// 삭제처럼 끝나면 폼 자체가 화면에서 사라지는 작업도 결과를 알리도록, action이 답한 순간에 띄운다
export function withToast(
  action: (prev: ActionState, form: FormData) => Promise<ActionState>,
) {
  return async (prev: ActionState, form: FormData) => {
    const state = await action(prev, form);
    toastSuccess(state);
    return state;
  };
}

// Server Action 결과. 성공은 토스트, 실패는 고칠 때까지 폼 안에 남는 오류 문장이다.
// 칸별 오류(fieldErrors)는 각 입력칸의 error로 따로 넘긴다.
export function FormMessage({ state }: { state: ActionState }) {
  useEffect(() => toastSuccess(state), [state]);
  return state.status === "error" ? <Alert>{state.message}</Alert> : null;
}
