import { Icon } from "@/components/ui/icon";
import type { Metadata } from "next";
import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { Alert } from "@/components/ui/alert";
import { StatusMenu } from "@/components/tasks/status-menu";
import { OverdueBadge, TaskStatusBadge } from "@/components/ui/badge";
import { FOCUS_RING } from "@/components/ui/link-button";
import { PageHeader } from "@/components/ui/page-header";
import { ROLE_LABELS } from "@/lib/auth/roles";
import { getCurrentUserId, requireMember } from "@/lib/auth/session";
import { formatDate, isOverdue, todayInSeoul } from "@/lib/dates";
import {
  departmentSelectOptions,
  getTermOrgOptions,
  memberSelectOptions,
} from "@/lib/org/options";
import { createClient } from "@/lib/supabase/server";
import {
  buildOrgChart,
  type OrgGroup,
  type OrgPerson,
} from "@/lib/tasks/org-chart";
import {
  TASK_STATUS_LABELS,
  TASK_STATUS_ORDER,
  type TaskStatus,
} from "@/lib/tasks/labels";
import { PageSuspense } from "@/components/ui/page-suspense";
import { ActionForm } from "@/components/ui/action-form";
import { DialogButton } from "@/components/ui/dialog-button";
import { MultiSelectField } from "@/components/ui/form-field";
import { assignTask } from "../tasks/actions";
import { AssignButton } from "./assign-button";

export const metadata: Metadata = {
  title: "업무 트래커",
};

// 업무 공간 > 업무 트래커 (관리에서 옮겨 왔다). 사이드바도 같은 Role에게만 보인다
const TEAM_TASKS_ROLES = ["EXECUTIVE", "DIRECTOR"] as const;

type Task = {
  id: string;
  title: string;
  status: TaskStatus;
  due_date: string | null;
  assignees: { user_id: string }[];
  department_id: string | null;
  canChange: TaskStatus[]; // 배지를 눌러 바꿀 수 있는 상태. 비면 배지만 보인다
};

// 조직도처럼 회장단 → 국(국장 → 국원)을 보여 주고, 사람마다 끝나지 않은 업무를 펼쳐 볼 수 있게 한다.
// 회장단은 전체, 국장은 자기 국만. 업무는 RLS가 볼 수 있는 것만 돌려준다.
export default function TeamTasksPage() {
  return (
    <div className="min-w-0 space-y-6">
      <PageHeader icon="chart" title="업무 트래커" />
      <PageSuspense fallback={<p role="status">불러오는 중…</p>}>
        <TeamTasksContent />
      </PageSuspense>
    </div>
  );
}

async function TeamTasksContent() {
  const membership = await requireMember("/team-tasks", TEAM_TASKS_ROLES);
  const me = await getCurrentUserId();
  const supabase = await createClient();
  const [org, tasksResult] = await Promise.all([
    getTermOrgOptions(membership.termId),
    supabase
      .from("tasks")
      .select(
        "id, title, status, due_date, assignees:task_assignees(user_id), department_id, manager_id, visibility_mode",
      )
      .eq("term_id", membership.termId)
      .neq("status", "DONE")
      .is("archived_at", null)
      .order("due_date", { ascending: true, nullsFirst: false }),
  ]);
  if (tasksResult.error)
    return <Alert>업무를 불러오지 못했습니다. 새로고침해 주세요.</Alert>;

  const today = todayInSeoul();
  const options = {
    departments: [
      ...departmentSelectOptions(org.departments),
      { value: "NONE", label: "담당국 없음" },
    ],
    members: memberSelectOptions(org.members),
  };
  // 업무 목록과 같은 기준. 실제 검사는 change_task_status가 한다
  const tasks = tasksResult.data.map((t): Task => {
    const canManage =
      membership.role === "EXECUTIVE" ||
      t.manager_id === me ||
      (t.visibility_mode === "DEFAULT" &&
        t.department_id === membership.departmentId);
    const isAssignee = t.assignees.some((a) => a.user_id === me);
    return {
      ...t,
      canChange: TASK_STATUS_ORDER.filter(
        (s) =>
          s !== t.status && (canManage || (isAssignee && s !== "DONE")),
      ),
    };
  });
  const groups = buildOrgChart<Task>(org, tasks, membership);
  const [executives, departments] =
    groups[0]?.key === "executives"
      ? [groups[0], groups.slice(1)]
      : [null, groups];

  return (
    <div className="space-y-6">
      {executives && (
        <section aria-labelledby="org-executives" className="mx-auto max-w-xl">
          <GroupCard
            group={executives}
            options={options}
            today={today}
            headingId="org-executives"
          />
        </section>
      )}
      {executives && departments.length > 0 && (
        <div
          aria-hidden="true"
          className="mx-auto h-6 w-px bg-zinc-300 dark:bg-zinc-700"
        />
      )}
      {departments.length === 0 ? (
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          볼 수 있는 국이 없습니다.
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {departments.map((g) => (
            <section key={g.key} aria-labelledby={`org-${g.key}`}>
              <GroupCard
                group={g}
                options={options}
                today={today}
                headingId={`org-${g.key}`}
              />
            </section>
          ))}
        </div>
      )}
    </div>
  );
}

type AssignOptions = Pick<
  ComponentProps<typeof AssignButton>,
  "departments" | "members"
>;

function GroupCard({
  group,
  options,
  today,
  headingId,
}: {
  group: OrgGroup<Task>;
  options: AssignOptions;
  today: string;
  headingId: string;
}) {
  const total = new Set(
    [
      ...group.people.flatMap((person) => person.tasks),
      ...group.unassigned,
    ].map((task) => task.id),
  ).size;
  // 이 묶음 사람을 먼저 보여 준다
  const inGroup = new Set(group.people.map((p) => p.userId));
  const candidates = [
    ...options.members.filter((m) => inGroup.has(m.value)),
    ...options.members.filter((m) => !inGroup.has(m.value)),
  ];
  return (
    <div className="rounded-xl border border-zinc-200 bg-surface shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
      <div className="flex items-center justify-between gap-2 border-b border-zinc-200 px-4 py-4 dark:border-zinc-800">
        <h2 id={headingId} className="font-bold">
          {group.title}
        </h2>
        <span className="text-sm text-zinc-600 dark:text-zinc-400">
          진행 중인 업무 {total}건
        </span>
      </div>
      {group.people.length === 0 ? (
        <p className="px-4 py-4 text-sm text-zinc-600 dark:text-zinc-400">
          구성원이 없습니다.
        </p>
      ) : (
        <ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
          {group.people.map((p) => (
            <PersonRow key={p.userId} person={p} today={today}>
              <AssignButton
                {...options}
                name={p.name}
                userId={p.userId}
                defaultDepartmentId={
                  group.key === "executives" ? "NONE" : group.key
                }
              />
            </PersonRow>
          ))}
        </ul>
      )}
      {group.unassigned.length > 0 && (
        <details className="border-t border-zinc-200 dark:border-zinc-800">
          <summary
            className={`cursor-pointer px-4 py-2 text-sm text-zinc-600 hover:bg-zinc-50 dark:text-zinc-400 dark:hover:bg-zinc-800/60 ${FOCUS_RING}`}
          >
            담당자 없는 업무 {group.unassigned.length}건
          </summary>
          <TaskList
            tasks={group.unassigned}
            today={today}
            action={(task) => (
              <DialogButton label="배분" title={`${task.title} 배분`}>
                <ActionForm
                  action={assignTask}
                  submitLabel="배분하기"
                  pendingLabel="배분하는 중…"
                  closeOnSuccess
                >
                  <input type="hidden" name="task_id" value={task.id} />
                  <MultiSelectField
                    label="담당자"
                    name="assignee_ids"
                    options={candidates}
                  />
                </ActionForm>
              </DialogButton>
            )}
          />
        </details>
      )}
    </div>
  );
}

function PersonRow({
  person,
  today,
  children,
}: {
  person: OrgPerson<Task>;
  today: string;
  children: ReactNode;
}) {
  const overdue = person.tasks.filter((t) =>
    isOverdue(t.due_date, false, today),
  ).length;
  // 국원은 국장 아래에 들여 써서 조직도처럼 보이게 한다
  const indent = person.role === "MEMBER" ? "pl-6" : "pl-4";
  return (
    <li className="relative">
      <details className="group">
        <summary
          className={`flex min-h-12 cursor-pointer list-none items-center justify-between gap-2 py-2 pr-14 hover:bg-zinc-50 dark:hover:bg-zinc-800/60 ${indent} ${FOCUS_RING}`}
        >
          <span className="flex min-w-0 items-center gap-2">
            {person.role === "MEMBER" && (
              <span aria-hidden="true" className="text-zinc-400">
                └
              </span>
            )}
            <span className="truncate font-medium">{person.name}</span>
            <span className="shrink-0 text-xs text-zinc-600 dark:text-zinc-400">
              {ROLE_LABELS[person.role]}
            </span>
          </span>
          <span className="flex shrink-0 items-center gap-2 text-xs">
            <span className="text-zinc-600 dark:text-zinc-400">
              업무 {person.tasks.length}
            </span>
            {overdue > 0 && (
              <span className="font-semibold text-danger">
                마감 지남 {overdue}
              </span>
            )}
            <span
              aria-hidden="true"
              className="text-zinc-400 transition-transform group-open:rotate-90"
            ><Icon name="chevron-right" /></span>
          </span>
        </summary>
        {person.tasks.length === 0 ? (
          <p
            className={`pb-4 text-sm text-zinc-600 dark:text-zinc-400 ${indent}`}
          >
            맡은 업무가 없습니다.
          </p>
        ) : (
          <TaskList tasks={person.tasks} today={today} />
        )}
      </details>
      {children}
    </li>
  );
}

function TaskList({
  tasks,
  today,
  action,
}: {
  tasks: Task[];
  today: string;
  action?: (task: Task) => ReactNode;
}) {
  return (
    <ul className="space-y-2 px-4 pb-4">
      {tasks.map((t) => (
        <li key={t.id} className="flex items-center gap-2">
          <Link
            href={`/tasks/${t.id}`}
            className={`block min-w-0 flex-1 rounded-md bg-zinc-50 px-4 py-2 text-sm hover:bg-coral-50 dark:bg-zinc-800/60 dark:hover:bg-zinc-800 ${FOCUS_RING}`}
          >
            {/* 국 카드는 좁아서 제목을 한 줄 다 쓰고, 마감일·상태는 아랫줄에 둔다 */}
            <span className="block truncate font-medium">{t.title}</span>
            <span className="mt-2 flex flex-wrap items-center gap-2 text-xs text-zinc-600 dark:text-zinc-400">
              {t.due_date && <span>{formatDate(t.due_date, today)}</span>}
              <StatusMenu
                taskId={t.id}
                options={t.canChange.map((s) => ({
                  value: s,
                  label: TASK_STATUS_LABELS[s],
                  badge: <TaskStatusBadge status={s} />,
                }))}
              >
                <TaskStatusBadge status={t.status} />
              </StatusMenu>
              {isOverdue(t.due_date, false, today) && <OverdueBadge />}
            </span>
          </Link>
          {action?.(t)}
        </li>
      ))}
    </ul>
  );
}
