"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { ActionForm } from "@/components/ui/action-form";
import { Button } from "@/components/ui/button";
import {
  SelectField,
  TextareaField,
  TextField,
} from "@/components/ui/form-field";
import { initialActionState } from "@/lib/actions/result";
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

// 구글 폼처럼 질문을 카드로 늘어놓는다. 평소엔 지원자가 보는 모습이고, 누른 카드 하나만 편집 칸이 펼쳐진다.
// 순서는 카드 왼쪽 ≡ 손잡이를 끌어 바꾼다
export function QuestionCards({
  rid,
  questions,
  editable,
}: {
  rid: string;
  questions: Question[];
  editable: boolean;
}) {
  const [openId, setOpenId] = useState<string | null>(null);
  // 질문을 새로 추가하면 그 질문(맨 뒤)을 바로 편다
  const [count, setCount] = useState(questions.length);
  if (questions.length !== count) {
    if (questions.length > count) setOpenId(questions.at(-1)?.id ?? null);
    setCount(questions.length);
  }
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
            node: (
              <QuestionCard
                rid={rid}
                q={q}
                index={i}
                open={openId === q.id}
                onOpen={() => setOpenId(q.id)}
                onClose={() => setOpenId(null)}
              />
            ),
          }))}
        />
      )}
      {!editable &&
        questions.map((q, i) => (
          <div key={q.id} className={PREVIEW_CARD}>
            <QuestionPreview q={q} index={i} />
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

const PREVIEW_CARD =
  "rounded-xl border border-zinc-200 bg-surface p-5 dark:border-zinc-800";

// 지원자에게 보이는 모습(입력은 안 되는 미리보기)
function QuestionPreview({ q, index }: { q: Question; index: number }) {
  return (
    <span className="block space-y-3">
      <span className="block">
        <span className="block font-semibold">
          {index + 1}. {q.label || "(제목 없는 질문)"}
          {q.required && (
            <span className="ml-1 text-red-700 dark:text-red-400">*</span>
          )}
          {q.kind === "MULTI" && (
            <span className="ml-1 text-xs font-normal text-muted">
              (여러 개 선택)
            </span>
          )}
        </span>
        {q.description && (
          <span className="mt-1 block whitespace-pre-line text-sm text-muted">
            {q.description}
          </span>
        )}
      </span>
      {isChoiceKind(q.kind) ? (
        <span className="block space-y-1.5">
          {q.options.map((o) => (
            <span key={o} className="flex items-center gap-3 text-sm">
              <span
                aria-hidden
                className={`size-4 shrink-0 border border-zinc-400 ${q.kind === "SINGLE" ? "rounded-full" : "rounded"}`}
              />
              {o}
            </span>
          ))}
        </span>
      ) : (
        <span
          className={`block border-b border-dotted border-zinc-400 pb-1 text-sm text-muted ${q.kind === "LONG" ? "w-full pt-6" : "w-full max-w-sm"}`}
        >
          {q.kind === "LINK"
            ? "https://"
            : `${QUESTION_KIND_LABELS[q.kind]} · ${q.max_length}자까지`}
        </span>
      )}
    </span>
  );
}

function QuestionCard({
  rid,
  q,
  index,
  open,
  onOpen,
  onClose,
}: {
  rid: string;
  q: Question;
  index: number;
  open: boolean;
  onOpen: () => void;
  onClose: () => void;
}) {
  const [kind, setKind] = useState<string>(q.kind);
  const [options, setOptions] = useState<string[]>(
    q.options.length > 0 ? q.options : [""],
  );
  const choice = isChoiceKind(kind);
  // 저장 버튼 없이: 입력을 멈추고 0.7초 뒤(또는 접을 때) 저장한다. 저장 중에 또 고치면 끝난 뒤 한 번 더 저장한다
  const form = useRef<HTMLFormElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [status, setStatus] = useState<"idle" | "dirty" | "saved" | string>(
    "idle",
  );
  const [saving, startSaving] = useTransition();
  const saveNow = () => {
    clearTimeout(timer.current);
    if (!form.current) return;
    const data = new FormData(form.current);
    startSaving(async () => {
      const result = await saveQuestion(initialActionState, data);
      setStatus(result.status === "error" ? result.message : "saved");
    });
  };
  const schedule = () => {
    setStatus("dirty");
    clearTimeout(timer.current);
    timer.current = setTimeout(saveNow, 700);
  };
  const close = () => {
    if (status === "dirty") saveNow();
    onClose();
  };
  // 펼치면 질문 칸으로 초점을 옮긴다(키보드로 연 사람도 바로 고친다)
  useEffect(() => {
    if (open) document.getElementById(`ql-${q.id}`)?.focus();
  }, [open, q.id]);
  // 카드 바깥을 누르면 접는다(아직 저장 안 된 입력은 접으며 바로 저장한다)
  const box = useRef<HTMLElement>(null);
  const closeRef = useRef(close);
  useEffect(() => {
    closeRef.current = close;
  });
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) closeRef.current();
    };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [open]);
  return (
    <>
      {/* 접힌 카드: 누르면 편집. 편집 칸은 접혀도 그대로 두어 저장 안 한 입력이 사라지지 않는다 */}
      {!open && (
        <button
          type="button"
          onClick={onOpen}
          aria-label={`${index + 1}번 질문 "${q.label}" 고치기`}
          className={`${PREVIEW_CARD} w-full text-left transition-colors hover:border-zinc-300 hover:bg-zinc-50 focus-visible:outline-2 focus-visible:outline-accent dark:hover:border-zinc-700 dark:hover:bg-zinc-900`}
        >
          <QuestionPreview q={q} index={index} />
        </button>
      )}
      <section
        ref={box}
        aria-label={`${index + 1}번 질문 편집`}
        hidden={!open}
        // 입력칸·버튼이 아닌 빈 곳을 한 번 더 누르면 접는다
        onClick={(e) => {
          if (
            !(e.target as HTMLElement).closest(
              "input, select, textarea, button, label, a, fieldset, [role=alert]",
            )
          )
            close();
        }}
        className="space-y-3 rounded-xl border border-zinc-200 border-l-4 border-l-accent bg-surface p-4 shadow-sm dark:border-zinc-800 dark:border-l-accent"
      >
        <form
          ref={form}
          onChange={schedule}
          onSubmit={(e) => {
            e.preventDefault();
            saveNow();
          }}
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
          <TextareaField
            id={`qd-${q.id}`}
            label="설명 (선택)"
            name="description"
            rows={3}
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
                    onClick={() => {
                      setOptions(options.filter((_, j) => j !== i));
                      schedule();
                    }}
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
          <p
            role={
              status !== "idle" && status !== "dirty" && status !== "saved"
                ? "alert"
                : "status"
            }
            className={`min-h-5 text-sm ${status !== "idle" && status !== "dirty" && status !== "saved" ? "text-danger" : "text-muted"}`}
          >
            {saving
              ? "저장 중…"
              : status === "dirty"
                ? "고치는 중…"
                : status === "saved"
                  ? "자동 저장됨"
                  : status === "idle"
                    ? "고치면 자동으로 저장됩니다."
                    : status}
          </p>
        </form>
        <div className="flex flex-wrap items-start gap-2 border-t border-zinc-200 pt-3 dark:border-zinc-800">
          <Button variant="secondary" icon="collapse" onClick={close}>
            접기
          </Button>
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
    </>
  );
}
