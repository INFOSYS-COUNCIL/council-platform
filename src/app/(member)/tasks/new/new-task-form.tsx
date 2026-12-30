"use client";

import { DateTimePicker } from "@/components/ui/date-time-picker";
import { useActionState, useEffect, useRef } from "react";
import {
  SelectField,
  MultiSelectField,
  TextareaField,
  TextField,
  type SelectOption,
} from "@/components/ui/form-field";
import { FormMessage } from "@/components/ui/form-message";
import { keepInput } from "@/components/ui/keep-input";
import { SubmitButton } from "@/components/ui/submit-button";
import { initialActionState } from "@/lib/actions/result";
import {
  TASK_PRIORITY_LABELS,
  TASK_PRIORITY_ORDER,
  VISIBILITY_LABELS,
} from "@/lib/tasks/labels";
import { createTask } from "../actions";

const PRIORITY_OPTIONS = TASK_PRIORITY_ORDER.map((p) => ({ value: p, label: TASK_PRIORITY_LABELS[p] }));

export function NewTaskForm({
  departments,
  members,
  defaultDepartmentId,
  assigneeId,
}: {
  departments: SelectOption[];
  members: SelectOption[];
  defaultDepartmentId: string;
  // 창에서 특정 사람에게 배분할 때. 만든 뒤 상세로 가지 않고 창만 닫는다
  assigneeId?: string;
}) {
  const [state, formAction] = useActionState(createTask, initialActionState);
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.status === "success") formRef.current?.closest("dialog")?.close();
  }, [state]);
  const errors = state.status === "error" ? (state.fieldErrors ?? {}) : {};

  // 실패하면 입력한 값을 그대로 두도록 defaultValue는 처음 한 번만 쓰인다
  return (
    <form ref={formRef} action={formAction} onSubmit={keepInput(formAction)} className={`space-y-6 ${assigneeId ? "" : "max-w-2xl"}`}>
      {assigneeId && <input type="hidden" name="stay" value="1" />}
      <TextField label="제목" name="title" required maxLength={100} error={errors.title} />
      <TextareaField
        label="설명"
        name="description"
        rows={5}
        maxLength={10000}
        hint="참고 링크는 설명에 적어 주세요. 파일은 행사 자료로 올립니다."
      />
      <div className="grid gap-6 sm:grid-cols-2">
        <SelectField
          label="담당 국"
          name="department_id"
          required
          options={departments}
          placeholder="선택하세요"
          defaultValue={defaultDepartmentId}
          error={errors.department_id}
        />
        <MultiSelectField
          label="담당자"
          name="assignee_ids"
          options={members}
          defaultValue={assigneeId ? [assigneeId] : []}
          hint="여러 명을 선택할 수 있습니다. 비워 두면 담당자 없이 만듭니다."
          error={errors.assignee_ids}
        />
        <SelectField
          label="우선순위"
          name="priority"
          required
          options={PRIORITY_OPTIONS}
          defaultValue="NORMAL"
          error={errors.priority}
        />
        <div aria-hidden="true" className="hidden sm:block" />
        <DateTimePicker withTime={false} label="시작일" name="start_date" defaultValue="" error={errors.start_date} />
        <DateTimePicker withTime={false} label="마감일" name="due_date" defaultValue="" error={errors.due_date} />
      </div>

      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">공개 모드</legend>
        {(["DEFAULT", "RESTRICTED"] as const).map((mode) => (
          <label key={mode} className="flex gap-2 rounded-md border border-zinc-300 p-4 has-checked:border-coral-700 dark:border-zinc-700 dark:has-checked:border-coral-400">
            <input type="radio" name="visibility_mode" value={mode} defaultChecked={mode === "DEFAULT"} />
            <span>
              <span className="block font-medium">{VISIBILITY_LABELS[mode].label}</span>
              <span className="block text-sm text-zinc-600 dark:text-zinc-400">
                {VISIBILITY_LABELS[mode].description}
              </span>
            </span>
          </label>
        ))}
        {errors.visibility_mode && (
          <p className="text-sm text-danger">{errors.visibility_mode}</p>
        )}
      </fieldset>

      <SubmitButton pendingLabel="만드는 중…">업무 만들기</SubmitButton>
      <FormMessage state={state} />
    </form>
  );
}
