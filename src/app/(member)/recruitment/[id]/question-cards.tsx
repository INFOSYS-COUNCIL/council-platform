"use client";

import { useState } from "react";
import { ActionForm } from "@/components/ui/action-form";
import { Button } from "@/components/ui/button";
import { SelectField, TextField } from "@/components/ui/form-field";
import { isChoiceKind, QUESTION_KIND_LABELS } from "@/lib/recruitment";
import { SortableList } from "@/components/ui/sortable-list";
import {
  addQuestion,
  deleteQuestion,
  reorderQuestions,
  saveQuestion,
} from "../actions";

export type Question = {
  id: string;
  label: string;
  description: string;
  kind: keyof typeof QUESTION_KIND_LABELS;
  required: boolean;
  max_length: number;
  options: string[];
};

const KIND_OPTIONS = Object.entries(QUESTION_KIND_LABELS).map(
  ([value, label]) => ({ value, label }),
);

// 구글 폼처럼 질문을 카드로 늘어놓고 그 자리에서 고친다. 순서는 카드 왼쪽 ≡ 손잡이를 끌어 바꾼다
export function QuestionCards({
  rid,
  questions,
  editable,
}: {
  rid: string;
  questions: Question[];
  editable: boolean;
}) {
  return (
    <div className="space-y-4">
      {questions.length === 0 && (
        <p className="text-sm text-muted">질문이 없으면 지망만 받습니다.</p>
      )}
      {editable && questions.length > 0 && (
        <SortableList
          onReorder={reorderQuestions}
          className="space-y-4"
          itemClassName="items-start"
          items={questions.map((q, i) => ({
            id: q.id,
            label: q.label,
            node: <QuestionCard rid={rid} q={q} index={i} />,
          }))}
        />
      )}
      {!editable &&
        questions.map((q, i) => (
          <div
            key={q.id}
            className="rounded-xl border border-zinc-200 p-4 dark:border-zinc-800"
          >
            <p className="font-medium">
              {i + 1}. {q.label}
            </p>
            <p className="text-sm text-muted">
              {QUESTION_KIND_LABELS[q.kind]} · {q.required ? "필수" : "선택"}
              {isChoiceKind(q.kind) && ` · ${q.options.join(", ")}`}
            </p>
          </div>
        ))}
      {editable && (
        <ActionForm
          action={addQuestion}
          submitLabel="질문 추가"
          variant="secondary"
          className=""
        >
          <input type="hidden" name="recruitmentId" value={rid} />
        </ActionForm>
      )}
    </div>
  );
}

function QuestionCard({
  rid,
  q,
  index,
}: {
  rid: string;
  q: Question;
  index: number;
}) {
  const [kind, setKind] = useState<string>(q.kind);
  const [options, setOptions] = useState<string[]>(
    q.options.length > 0 ? q.options : [""],
  );
  const choice = isChoiceKind(kind);
  return (
    <section
      aria-label={`${index + 1}번 질문`}
      className="space-y-3 rounded-xl border border-zinc-200 border-l-4 border-l-accent bg-surface p-4 dark:border-zinc-800 dark:border-l-accent"
    >
      <ActionForm
        action={saveQuestion}
        submitLabel="저장"
        className="space-y-3"
      >
        <input type="hidden" name="recruitmentId" value={rid} />
        <input type="hidden" name="id" value={q.id} />
        <div className="grid gap-3 sm:grid-cols-[1fr_10rem]">
          <TextField
            id={`ql-${q.id}`}
            label={`${index + 1}. 질문`}
            name="label"
            required
            maxLength={200}
            defaultValue={q.label}
          />
          <SelectField
            id={`qk-${q.id}`}
            label="답 형식"
            name="kind"
            options={KIND_OPTIONS}
            value={kind}
            onChange={(e) => setKind(e.target.value)}
          />
        </div>
        <TextField
          id={`qd-${q.id}`}
          label="설명 (선택)"
          name="description"
          maxLength={500}
          defaultValue={q.description}
        />
        {choice ? (
          <fieldset className="space-y-2">
            <legend className="text-sm font-medium">선택지</legend>
            {options.map((o, i) => (
              <div key={i} className="flex items-center gap-2">
                <span
                  aria-hidden
                  className={`size-4 shrink-0 border border-zinc-400 ${kind === "SINGLE" ? "rounded-full" : "rounded"}`}
                />
                <input
                  aria-label={`선택지 ${i + 1}`}
                  name="options"
                  value={o}
                  maxLength={100}
                  onChange={(e) =>
                    setOptions(
                      options.map((x, j) => (j === i ? e.target.value : x)),
                    )
                  }
                  className="min-h-11 flex-1 rounded-lg border border-border-input bg-surface px-3 text-base sm:text-sm focus-visible:outline-2 focus-visible:outline-accent"
                />
                <Button
                  variant="secondary"
                  icon="close"
                  aria-label={`선택지 ${i + 1} 빼기`}
                  disabled={options.length === 1}
                  onClick={() => setOptions(options.filter((_, j) => j !== i))}
                />
              </div>
            ))}
            {options.length < 20 && (
              <Button
                variant="secondary"
                icon="plus"
                onClick={() => setOptions([...options, ""])}
              >
                선택지 추가
              </Button>
            )}
          </fieldset>
        ) : (
          <TextField
            id={`qm-${q.id}`}
            label="최대 글자 수"
            name="maxLength"
            type="number"
            min={1}
            max={5000}
            defaultValue={q.max_length}
            className="max-w-40"
          />
        )}
        <label className="flex min-h-11 items-center gap-2 text-sm">
          <input
            type="checkbox"
            name="required"
            defaultChecked={q.required}
            className="size-4 accent-accent"
          />
          필수
        </label>
      </ActionForm>
      <div className="flex flex-wrap gap-2 border-t border-zinc-200 pt-3 dark:border-zinc-800">
        <ActionForm
          action={deleteQuestion}
          submitLabel="삭제"
          variant="secondary"
          className="ml-auto"
          confirmMessage={`"${q.label}" 질문을 지울까요?`}
        >
          <input type="hidden" name="id" value={q.id} />
        </ActionForm>
      </div>
    </section>
  );
}
