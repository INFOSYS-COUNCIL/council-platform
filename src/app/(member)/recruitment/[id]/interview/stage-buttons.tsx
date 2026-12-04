"use client";

import { useState, useTransition } from "react";
import type { InterviewStage } from "@/lib/recruitment";
import { moveInterviewStage } from "../../actions";

// 기록지 맨 아래: 면접 전 → 면접 완료, 면접 완료 → 합격·불합격(회장단), 결과가 있으면 되돌리기(회장단)
export function StageButtons({
  applicationId,
  stage,
  canDecide,
}: {
  applicationId: string;
  stage: InterviewStage;
  canDecide: boolean;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");
  const move = (next: InterviewStage) =>
    startTransition(async () => {
      setError("");
      const result = await moveInterviewStage(applicationId, next);
      if (result.status === "error") setError(result.message);
    });
  const button = (next: InterviewStage, label: string, primary = false) => (
    <button
      type="button"
      disabled={pending}
      onClick={() => move(next)}
      className={`text-action ${primary ? "text-action-primary" : "text-action-secondary"} min-h-11 px-4 text-sm font-semibold disabled:opacity-50`}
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
      {stage === "DONE" && canDecide && (
        <>
          {button("BEFORE", "면접 전으로")}
          {button("FAILED", "불합격")}
          {button("PASSED", "합격", true)}
        </>
      )}
      {(stage === "PASSED" || stage === "FAILED") &&
        canDecide &&
        button("DONE", "결과 취소")}
    </>
  );
}
