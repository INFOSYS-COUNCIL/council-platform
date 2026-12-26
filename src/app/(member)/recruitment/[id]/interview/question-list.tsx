"use client";

import { useState, useTransition } from "react";
import { Icon } from "@/components/ui/icon";
import { initialActionState, type ActionState } from "@/lib/actions/result";
import { SortableList } from "@/components/ui/sortable-list";
import {
  deleteInterviewQuestion,
  reorderInterviewQuestions,
  saveInterviewQuestion,
} from "../../actions";

type Item = { id: string; label: string };

// 면접 질문 한 묶음: ≡ 손잡이(끌어서 순서)·번호 목록 + 연필(고치기)·휴지통(지우기) + 아래 추가 칸
export function QuestionList({
  recruitmentId,
  departmentId,
  applicationId,
  items,
  editable,
  placeholder = "질문을 입력하고 추가를 누르세요",
}: {
  recruitmentId: string;
  departmentId?: string | null;
  applicationId?: string | null;
  items: Item[];
  editable: boolean;
  placeholder?: string;
}) {
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [adding, setAdding] = useState("");
  const [deleting, setDeleting] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  function run(
    call: (data: FormData) => Promise<ActionState>,
    fields: Record<string, string>,
    after?: () => void,
  ) {
    const data = new FormData();
    for (const [k, v] of Object.entries(fields)) data.set(k, v);
    setError("");
    startTransition(async () => {
      const result = await call(data);
      if (result.status === "error") setError(result.message);
      else after?.();
    });
  }
  const save = (data: FormData) =>
    saveInterviewQuestion(initialActionState, data);
  const remove = (data: FormData) =>
    deleteInterviewQuestion(initialActionState, data);
  const scope = {
    recruitmentId,
    ...(departmentId ? { departmentId } : {}),
    ...(applicationId ? { applicationId } : {}),
  };
  const iconButton =
    "inline-flex size-9 shrink-0 items-center justify-center rounded-lg text-muted hover:bg-zinc-100 hover:text-foreground disabled:opacity-50 dark:hover:bg-zinc-800";

  // 한 줄: 질문 글 + 연필·휴지통, 연필을 누르면 그 자리에서 고친다
  const row = (q: Item) => (
    <div className="flex min-h-12 items-center gap-2 text-sm">
      {deleting === q.id ? (
        <div
          role="alert"
          className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-2 rounded-lg border border-zinc-200 bg-surface px-4 py-2 dark:border-zinc-800"
        >
          <span className="min-w-0">
            이 질문을 지울까요? 기록이 남은 질문은 지울 수 없습니다.
          </span>
          <span className="flex gap-2">
            <button
              type="button"
              aria-busy={pending} disabled={pending}
              onClick={() => run(remove, { id: q.id }, () => setDeleting(null))}
              className="text-action text-action-primary min-h-12 px-4 text-sm font-semibold"
            >
              네, 지우기
            </button>
            <button
              type="button"
              onClick={() => setDeleting(null)}
              className="text-action text-action-secondary min-h-12 px-4 text-sm"
            >
              아니요
            </button>
          </span>
        </div>
      ) : editing === q.id ? (
        <form
          className="flex min-w-0 flex-1 gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            run(save, { ...scope, id: q.id, label: draft }, () =>
              setEditing(null),
            );
          }}
        >
          <label htmlFor={`edit-${q.id}`} className="sr-only">
            질문 고치기
          </label>
          <input
            id={`edit-${q.id}`}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            maxLength={300}
            autoFocus
            className="min-h-12 min-w-0 flex-1 rounded-lg border border-zinc-300 bg-surface px-4 dark:border-zinc-700"
          />
          <button
            type="submit"
            aria-busy={pending} disabled={pending}
            className="text-action text-action-primary min-h-12 px-4 text-sm font-semibold"
          >
            저장
          </button>
          <button
            type="button"
            onClick={() => setEditing(null)}
            className="text-action text-action-secondary min-h-12 px-4 text-sm"
          >
            취소
          </button>
        </form>
      ) : (
        <>
          <span className="min-w-0 flex-1 break-words py-2 leading-relaxed">
            {q.label}
          </span>
          {editable && (
            <>
              <button
                type="button"
                aria-label={`${q.label} 고치기`}
                className={iconButton}
                onClick={() => {
                  setDeleting(null);
                  setEditing(q.id);
                  setDraft(q.label);
                }}
              >
                <Icon name="edit" />
              </button>
              <button
                type="button"
                aria-label={`${q.label} 지우기`}
                disabled={pending}
                className={iconButton}
                onClick={() => {
                  setEditing(null);
                  setDeleting(q.id);
                }}
              >
                <Icon name="trash" />
              </button>
            </>
          )}
        </>
      )}
    </div>
  );

  return (
    <div className="space-y-2">
      {items.length === 0 && !editable && (
        <p className="text-sm text-muted">없음</p>
      )}
      {editable && items.length > 0 ? (
        <SortableList
          numbered
          onReorder={reorderInterviewQuestions}
          className="space-y-0"
          itemClassName="items-center rounded-lg pr-2 hover:bg-zinc-50 dark:hover:bg-zinc-900"
          items={items.map((q) => ({ id: q.id, label: q.label, node: row(q) }))}
        />
      ) : (
        <ol className="space-y-2">
          {items.map((q, i) => (
            <li key={q.id} className="flex items-baseline gap-2 py-2 text-sm">
              <span className="w-6 shrink-0 text-muted tabular-nums">
                {i + 1}.
              </span>
              <span className="min-w-0 flex-1 break-words leading-relaxed">
                {q.label}
              </span>
            </li>
          ))}
        </ol>
      )}
      {editable && (
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (adding.trim())
              run(save, { ...scope, label: adding }, () => setAdding(""));
          }}
        >
          <label
            htmlFor={`add-${departmentId ?? applicationId ?? "common"}`}
            className="sr-only"
          >
            질문 추가
          </label>
          <input
            id={`add-${departmentId ?? applicationId ?? "common"}`}
            value={adding}
            onChange={(e) => setAdding(e.target.value)}
            maxLength={300}
            placeholder={placeholder}
            className="min-h-12 min-w-0 flex-1 rounded-lg border border-zinc-300 bg-surface px-4 text-sm dark:border-zinc-700"
          />
          <button
            type="submit"
            aria-busy={pending} disabled={pending || !adding.trim()}
            className="text-action text-action-secondary inline-flex min-h-12 items-center gap-2 px-4 text-sm"
          >
            <Icon name="plus" /> 추가
          </button>
        </form>
      )}
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
