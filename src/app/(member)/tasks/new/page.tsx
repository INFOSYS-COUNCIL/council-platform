import type { Metadata } from "next";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui/detail";
import { PageHeader } from "@/components/ui/page-header";
import { requireMember } from "@/lib/auth/session";
import {
  departmentSelectOptions,
  getTermOrgOptions,
  memberSelectOptions,
} from "@/lib/org/options";
import { TASK_CREATE_ROLES } from "@/lib/tasks/labels";
import { NewTaskForm } from "./new-task-form";

export const metadata: Metadata = {
  title: "업무 만들기",
};

export default function NewTaskPage() {
  return (
    <div className="space-y-6">
      <PageHeader icon="tasks" title="업무 만들기" />
      <Suspense fallback={<Skeleton />}>
        <NewTaskContent />
      </Suspense>
    </div>
  );
}

async function NewTaskContent() {
  const membership = await requireMember("/tasks/new", TASK_CREATE_ROLES);
  const { departments, members } = await getTermOrgOptions(membership.termId);

  return (
    <NewTaskForm
      departments={[
        ...departmentSelectOptions(departments),
        { value: "NONE", label: "담당국 없음" },
      ]}
      members={memberSelectOptions(members)}
      // 국장은 자기 국 업무를 만드는 경우가 대부분이라 미리 고른다 (D-3)
      defaultDepartmentId={membership.departmentId ?? ""}
    />
  );
}
