"use client";

import { useState, useTransition } from "react";
import type { InterviewStage } from "@/lib/recruitment";
import { moveInterviewStage } from "../../actions";
import { type DeptOption, PassPicker } from "./pass-picker";

// 기록지 맨 아래: 면접 전 → 면접 완료, 면접 완료 → 합격·불합격(회장단), 결과가 있으면 되돌리기(회장단)
export function StageButtons({
  applicationId,
  stage,
  canDecide,
  departments,
  firstChoiceId,
}: {
  applicationId: string;
  stage: InterviewStage;
  canDecide: boolean;
  departments: DeptOption[];
  firstChoiceId: string;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");
  const [picking, setPicking] = useState(false);
  const move = (next: InterviewStage, dept?: string) =>
    startTransition(async () => {
      setError("");
      setPicking(false);
      const result = await moveInterviewStage(applicationId, next, dept);
      if (result.status === "error") setError(result.message);
    });
  const button = (next: InterviewStage, label: string, primary = false) => (
    <button
      type="button"
      aria-busy={pending} disabled={pending}
      onClick={() => move(next)}
      className={`text-action ${primary ? "text-action-primary" : "text-action-secondary"} min-h-12 px-4 text-sm font-semibold disabled:opacity-50`}
    >
      {label}
    </button>
  );

  return (
    <>
      {error && (
        <p role="alert" className="mr-auto self-center text-sm text-danger">
          {error}
        </p>
      )}
      {stage === "BEFORE" && button("DONE", "면접 완료", true)}
      {stage === "DONE" && canDecide && picking && (
        <PassPicker
          departments={departments}
          defaultId={firstChoiceId}
          disabled={pending}
          onConfirm={(dept) => move("PASSED", dept)}
          onCancel={() => setPicking(false)}
        />
      )}
      {stage === "DONE" && canDecide && !picking && (
        <>
          {button("BEFORE", "면접 전으로")}
          {button("FAILED", "불합격")}
          <button
            type="button"
            aria-busy={pending} disabled={pending}
            onClick={() => setPicking(true)}
            className="text-action text-action-primary min-h-12 px-4 text-sm font-semibold disabled:opacity-50"
          >
            합격
          </button>
        </>
      )}
      {(stage === "PASSED" || stage === "FAILED") &&
        canDecide &&
        button("DONE", "결과 취소")}
    </>
  );
}
