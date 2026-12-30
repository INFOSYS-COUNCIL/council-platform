import { ViewTransition } from "react";
import { TabBar } from "@/components/ui/tab-bar";
import type { Metadata } from "next";
import Link from "next/link";
import { Alert } from "@/components/ui/alert";
import { ActionForm } from "@/components/ui/action-form";
import { StatusMenu } from "@/components/tasks/status-menu";
import { DialogButton } from "@/components/ui/dialog-button";
import { SelectField } from "@/components/ui/form-field";
import { TaskControls } from "./task-controls";
import { changeTaskStatus } from "./actions";
import {
  InactiveAssigneeBadge,
  OverdueBadge,
  TaskPriorityBadge,
  TaskStatusBadge,
} from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import {
  FOCUS_RING,
  LinkButton,
  SecondaryLinkButton,
} from "@/components/ui/link-button";
import { PageHeader } from "@/components/ui/page-header";
import { Pagination, PillLink } from "@/components/ui/pagination";
import { getCurrentUserId, requireMember } from "@/lib/auth/session";
import { addDays, formatDate, isOverdue, todayInSeoul } from "@/lib/dates";
import { getCouncilProfile } from "@/lib/site";
import { getTermOrgOptions } from "@/lib/org/options";
import { createClient } from "@/lib/supabase/server";
import {
  TASK_CREATE_ROLES,
  TASK_PRIORITY_LABELS,
  TASK_PRIORITY_ORDER,
  TASK_STATUS_LABELS,
  TASK_STATUS_ORDER,
} from "@/lib/tasks/labels";
import {
  parseTaskListParams,
  TASK_TABS,
  TASKS_PER_PAGE,
  taskListHref,
  type TaskListParams,
} from "@/lib/tasks/list-params";
import { PageSuspense } from "@/components/ui/page-suspense";

export const metadata: Metadata = {
  title: "업무",
};

const TASK_SELECT =
  "id, title, description, status, priority, due_date, manager_id, department_id, visibility_mode, assignees:task_assignees(user_id, profile:profiles(display_name, email)), department:departments(name), mine:task_assignees()";

export default function TasksPage(props: PageProps<"/tasks">) {
  return (
    <PageSuspense fallback={<ListSkeleton />}>
      <TasksContent searchParams={props.searchParams} />
    </PageSuspense>
  );
}

function ListSkeleton() {
  return (
    <div className="space-y-2" aria-hidden="true">
      <div className="h-9 w-32 animate-pulse rounded-md bg-zinc-100 dark:bg-zinc-900" />
      {Array.from({ length: 5 }, (_, i) => (
        <div
          key={i}
          className="h-16 animate-pulse rounded-md bg-zinc-100 dark:bg-zinc-900"
        />
      ))}
    </div>
  );
}

async function TasksContent({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const membership = await requireMember("/tasks");
  const isExecutive = membership.role === "EXECUTIVE";
  const params = parseTaskListParams(await searchParams, isExecutive);
  const me = (await getCurrentUserId())!; // requireMember가 로그인을 확인했다
  const canCreate = TASK_CREATE_ROLES.includes(membership.role);

  // 볼 수 있는 업무만 RLS가 돌려준다. 탭은 그 안에서 다시 나누는 표시용 조건이다.
  const supabase = await createClient();
  const today = todayInSeoul();
  const { dueSoonDays } = await getCouncilProfile();
  const soon = addDays(today, dueSoonDays);
  const archived = params.tab === "archived";
  const base = () => {
    let q = supabase
      .from("tasks")
      .select(TASK_SELECT, { count: "exact" })
      .eq("term_id", membership.termId);
    q = archived ? q.not("archived_at", "is", null) : q.is("archived_at", null);
    // 내 업무 = 내가 담당자이거나 관리 책임자인 업무
    if (params.tab === "mine")
      q = q.eq("mine.user_id", me).or(`mine.not.is.null,manager_id.eq.${me}`);
    if (params.status) q = q.eq("status", params.status);
    if (params.q)
      q = q.ilike("title", `%${params.q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`);
    if (params.due !== "all") q = q.neq("status", "DONE");
    if (params.due === "overdue") q = q.lt("due_date", today);
    if (params.due === "today") q = q.eq("due_date", today);
    if (params.due === "soon")
      q = q.gte("due_date", today).lte("due_date", soon);
    return q;
  };

  const from = (params.page - 1) * TASKS_PER_PAGE;
  const normal = archived
    ? base()
    : base().or(`status.eq.DONE,due_date.is.null,due_date.gt.${soon}`);
  const ordered =
    params.sort === "newest"
      ? normal.order("created_at", { ascending: false })
      : params.sort === "due"
        ? normal.order("due_date", { ascending: true, nullsFirst: false })
        : normal
            .order("status")
            .order("due_date", { ascending: true, nullsFirst: false });
  const [{ data: tasks, count, error }, urgentResult, { members }] =
    await Promise.all([
      ordered.order("id").range(from, from + TASKS_PER_PAGE - 1),
      // shortcut: 급한 업무는 쪽 나누기 없이 50건까지. 더 많아지면 따로 쪽을 붙인다
      archived
        ? null
        : base()
            .neq("status", "DONE")
            .lte("due_date", soon)
            .order("due_date")
            .limit(50),
      getTermOrgOptions(membership.termId),
    ]);
  const urgent = urgentResult?.data ?? [];

  const activeIds = new Set(members.map((m) => m.userId));
  const totalPages = Math.max(1, Math.ceil((count ?? 0) / TASKS_PER_PAGE));
  const tabs = (Object.keys(TASK_TABS) as (keyof typeof TASK_TABS)[]).filter(
    (t) => isExecutive || t !== "all",
  );

  type Row = NonNullable<typeof tasks>[number];
  const row = (task: Row, isUrgent: boolean) => {
    const assigneeName =
      task.assignees
        .map(
          (assignee) =>
            assignee.profile?.display_name?.trim() ||
            assignee.profile?.email ||
            "(이름 없음)",
        )
        .join(", ") || "담당자 없음";
    const canManage =
      isExecutive ||
      task.manager_id === me ||
      (membership.role === "DIRECTOR" &&
        task.visibility_mode === "DEFAULT" &&
        task.department_id === membership.departmentId);
    const canStatus =
      !archived &&
      (canManage ||
        (task.status !== "DONE" &&
          task.assignees.some((a) => a.user_id === me)));
    const detailHref = `/tasks/${task.id}?returnTo=${encodeURIComponent(taskListHref(params, {}))}`;
    return (
      <ViewTransition key={task.id} default="none" update="move">
      <li className="flex items-center gap-2 pr-4">
        <Link
          href={detailHref}
          className={`min-w-0 flex-1 flex flex-col gap-2 p-4 lg:flex-row lg:items-center lg:justify-between ${FOCUS_RING} ${
            isUrgent
              ? "hover:bg-red-100/60 dark:hover:bg-red-900/40"
              : "hover:bg-zinc-50 dark:hover:bg-zinc-800"
          }`}
        >
          <span className="min-w-0">
            <span
              className={`block truncate text-sm font-semibold ${isUrgent ? "text-red-800 dark:text-red-200" : ""}`}
            >
              {task.title}
            </span>
            <span
              className={`block truncate text-xs ${isUrgent ? "text-red-700 dark:text-red-300" : "text-zinc-600 dark:text-zinc-400"}`}
            >
              {task.department?.name ?? "담당국 없음"} · {assigneeName}
              {task.due_date && ` · 마감 ${formatDate(task.due_date, today)}`}
            </span>
          </span>
          <span className="flex flex-wrap items-center gap-2">
            {canStatus ? (
              <StatusMenu
                taskId={task.id}
                options={(canManage ? TASK_STATUS_ORDER : TASK_STATUS_ORDER.filter((s) => s !== "DONE"))
                  .filter((s) => s !== task.status)
                  .map((s) => ({ value: s, label: TASK_STATUS_LABELS[s], badge: <TaskStatusBadge status={s} /> }))}
              >
                <TaskStatusBadge status={task.status} />
              </StatusMenu>
            ) : (
              <TaskStatusBadge status={task.status} />
            )}
            {/* 보통은 배지가 없어 빈 버튼이 되므로 메뉴도 두지 않는다 */}
            {canManage && !archived && task.priority !== "NORMAL" ? (
              <StatusMenu
                taskId={task.id}
                field="priority"
                options={TASK_PRIORITY_ORDER.filter((p) => p !== task.priority).map((p) => ({ value: p, label: TASK_PRIORITY_LABELS[p], badge: <TaskPriorityBadge priority={p} /> }))}
              >
                <TaskPriorityBadge priority={task.priority} />
              </StatusMenu>
            ) : (
              <TaskPriorityBadge priority={task.priority} />
            )}
            {isOverdue(task.due_date, task.status === "DONE", today) && (
              <OverdueBadge />
            )}
            {task.assignees.some(
              (assignee) => !activeIds.has(assignee.user_id),
            ) && <InactiveAssigneeBadge />}
          </span>
        </Link>
        <DialogButton label="상세" title={task.title} kind="drawer">
          <div className="flex flex-wrap gap-2">
            <TaskStatusBadge status={task.status} />
            <TaskPriorityBadge priority={task.priority} />
          </div>
          <dl className="grid grid-cols-[80px_1fr] gap-x-4 gap-y-2 text-sm">
            <dt className="text-muted">담당자</dt>
            <dd>{assigneeName}</dd>
            <dt className="text-muted">담당 국</dt>
            <dd>{task.department?.name ?? "담당국 없음"}</dd>
            <dt className="text-muted">마감</dt>
            <dd>{task.due_date ? formatDate(task.due_date, today) : "미정"}</dd>
          </dl>
          <p className="whitespace-pre-wrap text-sm leading-relaxed">
            {task.description || "등록한 설명이 없습니다."}
          </p>
          {canStatus && (
            <ActionForm action={changeTaskStatus} submitLabel="상태 저장">
              <input type="hidden" name="task_id" value={task.id} />
              <SelectField
                label="상태"
                name="status"
                defaultValue={task.status}
                options={(canManage
                  ? TASK_STATUS_ORDER
                  : TASK_STATUS_ORDER.filter((s) => s !== "DONE")
                ).map((s) => ({ value: s, label: TASK_STATUS_LABELS[s] }))}
              />
            </ActionForm>
          )}
          <LinkButton href={detailHref}>업무 전체 보기</LinkButton>
        </DialogButton>
      </li>
      </ViewTransition>
    );
  };

  return (
    <div className="space-y-6">
      <PageHeader
        icon="tasks"
        title="업무"
        description="담당 업무를 확인하고 우선순위에 맞춰 진행하세요."
        actions={
          canCreate && <LinkButton href="/tasks/new">업무 만들기</LinkButton>
        }
      />

      <TabBar label="업무 분류" className="flex gap-6 overflow-x-auto border-b border-zinc-200 dark:border-zinc-800">
        {tabs.map((t) => (
          <PillLink
            key={t}
            href={taskListHref(params, { tab: t })}
            current={params.tab === t}
          >
            {TASK_TABS[t]}
          </PillLink>
        ))}
      </TabBar>

      <div className="workspace-panel overflow-hidden">
        <TaskControls key={taskListHref(params, {})} params={params} />
        <div className="border-t border-zinc-200 px-4 py-4 dark:border-zinc-800">
          <StatusFilter params={params} />
        </div>
      </div>

      {error || urgentResult?.error ? (
        <Alert>
          불러오지 못했습니다.{" "}
          <SecondaryLinkButton href={taskListHref(params, {})} className="ml-2">
            다시 시도
          </SecondaryLinkButton>
        </Alert>
      ) : (
        <>
          {urgent.length > 0 && (
            <section aria-label="마감 임박·기한 초과" className="space-y-2">
              <h2 className="text-sm font-semibold text-red-700 dark:text-red-300">
                마감 임박·기한 초과 ({urgent.length})
              </h2>
              <ul className="divide-y divide-red-200 overflow-clip rounded-xl bg-danger-bg/50 dark:divide-red-900">
                {urgent.map((task) => row(task, true))}
              </ul>
            </section>
          )}
          {tasks.length > 0 ? (
            <ul className="workspace-list">
              {tasks.map((task) => row(task, false))}
            </ul>
          ) : (
            urgent.length === 0 && (
              <EmptyState
                title={
                  params.q || params.status || params.due !== "all"
                    ? "조건에 맞는 업무가 없습니다."
                    : "아직 업무가 없습니다."
                }
                action={
                  canCreate && !archived ? (
                    <LinkButton href="/tasks/new">+ 업무 만들기</LinkButton>
                  ) : undefined
                }
              />
            )
          )}
        </>
      )}

      <Pagination
        page={params.page}
        totalPages={totalPages}
        hrefFor={(page) => taskListHref(params, { page })}
      />
    </div>
  );
}

function StatusFilter({ params }: { params: TaskListParams }) {
  const options = [null, ...TASK_STATUS_ORDER] as const;
  return (
    <div
      className="flex items-center gap-2 overflow-x-auto pb-2 text-sm"
      role="group"
      aria-label="상태로 거르기"
    >
      {options.map((s) => (
        <Link
          key={s ?? "all"}
          href={taskListHref(params, { status: s })}
          aria-current={params.status === s ? "true" : undefined}
          className={`inline-flex min-h-12 shrink-0 items-center rounded-full border px-4 py-2 ${FOCUS_RING} ${
            params.status === s
              ? "border-accent/30 bg-accent-soft font-semibold text-accent"
              : "border-border-input bg-surface text-muted"
          }`}
        >
          {s ? TASK_STATUS_LABELS[s] : "모든 상태"}
        </Link>
      ))}
    </div>
  );
}
