"use client";

import Link from "next/link";
import { useOptimistic, useState, useTransition } from "react";
import { INTERVIEW_STAGES, type InterviewStage } from "@/lib/recruitment";
import { moveInterviewStage } from "../../actions";
import { type DeptOption, PassPicker } from "./pass-picker";

export type BoardCard = {
  id: string;
  name: string;
  time: string;
  choices: string[];
  firstChoiceId: string;
  passedDept: string | null;
  stage: InterviewStage;
  noteCount: number;
  href: string;
};

// 칸 사이를 드래그로 옮긴다. 면접 완료 카드에는 합격·불합격 버튼이 있고, 키보드로는 기록지 아래 버튼으로 옮긴다
export function InterviewBoard({
  cards,
  openId,
  departments,
  canDecide,
  readOnly = false,
}: {
  cards: BoardCard[];
  openId: string;
  departments: DeptOption[];
  canDecide: boolean;
  readOnly?: boolean;
}) {
  const [shown, move] = useOptimistic(
    cards,
    (
      list,
      { id, stage, dept }: { id: string; stage: InterviewStage; dept?: string },
    ) =>
      list.map((c) =>
        c.id === id
          ? {
              ...c,
              stage,
              passedDept: dept
                ? (departments.find((d) => d.id === dept)?.name ?? null)
                : c.passedDept,
            }
          : c,
      ),
  );
  const [picking, setPicking] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const [dragging, setDragging] = useState<string | null>(null);
  const [over, setOver] = useState<InterviewStage | null>(null);
  const [error, setError] = useState("");
  // 결과 칸(합격·불합격)은 회장단만 놓을 수 있다
  const canDrop = (stage: InterviewStage) =>
    !readOnly && (canDecide || stage === "BEFORE" || stage === "DONE");

  function drop(stage: InterviewStage) {
    const id = dragging;
    setDragging(null);
    setOver(null);
    if (id) moveTo(id, stage);
  }

  function moveTo(id: string, stage: InterviewStage, dept?: string) {
    if (!canDrop(stage) || shown.find((c) => c.id === id)?.stage === stage)
      return;
    setError("");
    setPicking(null);
    startTransition(async () => {
      move({ id, stage, dept });
      const result = await moveInterviewStage(id, stage, dept);
      if (result.status === "error") setError(result.message);
    });
  }

  return (
    <div className="space-y-3">
      {error && (
        <p
          role="alert"
          className="rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger"
        >
          {error}
        </p>
      )}
      <div className="overflow-x-auto pb-2">
        <div className="grid min-w-[56rem] grid-cols-4 gap-4">
          {INTERVIEW_STAGES.map(({ stage, label }) => {
            const list = shown.filter((c) => c.stage === stage);
            const active =
              dragging !== null && over === stage && canDrop(stage);
            return (
              <section
                key={stage}
                aria-label={`${label} ${list.length}명`}
                onDragOver={(e) => {
                  if (!dragging || !canDrop(stage)) return;
                  e.preventDefault();
                  setOver(stage);
                }}
                onDragLeave={() => setOver((s) => (s === stage ? null : s))}
                onDrop={(e) => {
                  e.preventDefault();
                  drop(stage);
                }}
                className={`flex min-h-[32rem] min-w-0 flex-col rounded-xl border p-3 transition-colors ${
                  active
                    ? "border-accent bg-blue-50 dark:bg-blue-950/30"
                    : "border-zinc-200 bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900"
                } ${dragging && !canDrop(stage) ? "opacity-50" : ""}`}
              >
                <h3 className="mb-3 flex items-center justify-between px-1 text-sm font-semibold">
                  {label}
                  <span className="font-normal text-muted tabular-nums">
                    {list.length}
                  </span>
                </h3>
                {list.length === 0 ? (
                  <p className="mt-6 text-center text-sm text-muted">
                    비어 있습니다.
                  </p>
                ) : (
                  <ul className="space-y-3">
                    {list.map((c) => (
                      <li
                        key={c.id}
                        className={`rounded-lg border border-zinc-200 bg-white shadow-sm hover:border-accent has-[a[aria-current]]:border-accent dark:border-zinc-800 dark:bg-zinc-950 ${
                          dragging === c.id ? "opacity-40" : ""
                        }`}
                      >
                        <Link
                          href={c.href}
                          scroll={false}
                          draggable={!readOnly}
                          onDragStart={(e) => {
                            e.dataTransfer.effectAllowed = "move";
                            e.dataTransfer.setData("text/plain", c.id);
                            setDragging(c.id);
                          }}
                          onDragEnd={() => {
                            setDragging(null);
                            setOver(null);
                          }}
                          aria-current={c.id === openId ? "true" : undefined}
                          className="block cursor-grab rounded-lg p-4 focus-visible:outline-2 focus-visible:outline-accent active:cursor-grabbing"
                        >
                          <span className="block text-base font-semibold">
                            {c.name}
                          </span>
                          <span className="mt-1 block text-xs text-muted">
                            {c.time || "일정 미정"}
                          </span>
                          <span className="mt-2 grid grid-cols-[4rem_1fr] gap-x-2 gap-y-0.5 text-xs">
                            {c.choices.map((d, i) => (
                              <span key={d} className="contents">
                                <span className="text-muted">{i + 1}지망</span>
                                <span className="truncate">{d}</span>
                              </span>
                            ))}
                            {c.passedDept && (
                              <span className="contents">
                                <span className="text-muted">합격 부서</span>
                                <span className="truncate font-semibold">
                                  {c.passedDept}
                                </span>
                              </span>
                            )}
                            <span className="text-muted">기록</span>
                            <span className="tabular-nums">{c.noteCount}</span>
                          </span>
                        </Link>
                        {c.stage === "DONE" &&
                          canDecide &&
                          picking === c.id && (
                            <div className="px-4 pb-4">
                              <PassPicker
                                departments={departments}
                                defaultId={c.firstChoiceId}
                                onConfirm={(dept) =>
                                  moveTo(c.id, "PASSED", dept)
                                }
                                onCancel={() => setPicking(null)}
                              />
                            </div>
                          )}
                        {c.stage === "DONE" &&
                          canDecide &&
                          picking !== c.id && (
                            <div className="grid grid-cols-2 gap-2 px-4 pb-4">
                              <button
                                type="button"
                                onClick={() => setPicking(c.id)}
                                className="text-action text-action-primary min-h-10 text-sm font-semibold"
                              >
                                합격
                              </button>
                              <button
                                type="button"
                                onClick={() => moveTo(c.id, "FAILED")}
                                className="text-action text-action-secondary min-h-10 text-sm font-semibold"
                              >
                                불합격
                              </button>
                            </div>
                          )}
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            );
          })}
        </div>
      </div>
    </div>
  );
}
