"use client";

import { useActionState } from "react";
import { SelectField, TextField, type SelectOption } from "@/components/ui/form-field";
import { DateTimePicker } from "@/components/ui/date-time-picker";
import { FormMessage } from "@/components/ui/form-message";
import { keepInput } from "@/components/ui/keep-input";
import { SubmitButton } from "@/components/ui/submit-button";
import { initialActionState } from "@/lib/actions/result";
import { MEETING_CATEGORY_OPTIONS } from "@/lib/meetings/labels";
import { createMeeting } from "../actions";
import type { MemberOption } from "@/lib/org/options";
import { MeetingEditorFields } from "../editor-fields";
import { MeetingScopeFields } from "../scope-fields";

export function NewMeetingForm({
  me,
  category,
  defaultMeetingAt,
  members,
  editorCandidates,
  departments,
  templates,
}: {
  me: string;
  category: string;
  defaultMeetingAt: string;
  members: SelectOption[];
  editorCandidates: MemberOption[];
  departments: SelectOption[];
  templates: SelectOption[];
}) {
  const [state, formAction] = useActionState(createMeeting, initialActionState);
  const errors = state.status === "error" ? (state.fieldErrors ?? {}) : {};

  return (
    <form action={formAction} onSubmit={keepInput(formAction)} className="max-w-2xl space-y-6">
      <TextField label="제목" name="title" required maxLength={100} error={errors.title} />
      <div className="grid gap-6 sm:grid-cols-2">
        <DateTimePicker label="회의 일시" name="meeting_at" required defaultValue={defaultMeetingAt} hint="한국 시간" error={errors.meeting_at} />
        <SelectField label="회의록 양식" name="template_id" options={templates} placeholder="빈 문서로 시작" error={errors.template_id} />
      </div>

      <SelectField label="구분" name="category" required options={MEETING_CATEGORY_OPTIONS} defaultValue={category} hint="회의록 목록에서 이 구분의 탭에 모입니다." error={errors.category} />

      <MeetingScopeFields departments={departments} error={errors.scope} />

      <SelectField label="대표 작성자" name="author_id" required options={members} defaultValue={me} hint="대표 작성자는 자동으로 편집자가 됩니다." error={errors.author_id} />

      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">편집자</legend>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">본문을 함께 고칠 사람입니다. 회장단은 지정하지 않아도 고칠 수 있습니다.</p>
        <MeetingEditorFields members={editorCandidates} defaultIds={[me]} />
      </fieldset>

      <SubmitButton pendingLabel="만드는 중…">회의록 만들기</SubmitButton>
      <FormMessage state={state} />
    </form>
  );
}
