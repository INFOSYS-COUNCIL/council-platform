"use client";

import { useActionState } from "react";
import type { SelectOption } from "@/components/ui/form-field";
import { FormMessage } from "@/components/ui/form-message";
import { keepInput } from "@/components/ui/keep-input";
import { SubmitButton } from "@/components/ui/submit-button";
import { initialActionState } from "@/lib/actions/result";
import { createPage } from "../actions";
import { PageFields } from "../page-fields";

export function NewPageForm({
  departments,
  members,
  tag,
}: {
  departments: SelectOption[];
  members: SelectOption[];
  tag?: string;
}) {
  const [state, formAction] = useActionState(createPage, initialActionState);
  const errors = state.status === "error" ? (state.fieldErrors ?? {}) : {};
  return (
    <form action={formAction} onSubmit={keepInput(formAction)} className="max-w-2xl space-y-6">
      <PageFields
        departments={departments}
        members={members}
        initial={{ title: "", tags: tag ? [tag] : [], scope: "ALL_COUNCIL", departmentIds: [], userIds: [] }}
        errors={errors}
      />
      <FormMessage state={state} />
      <SubmitButton>페이지 만들기</SubmitButton>
    </form>
  );
}
