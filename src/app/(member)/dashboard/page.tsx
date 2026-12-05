import { Icon, type IconName } from "@/components/ui/icon";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { redirect } from "next/navigation";
import {
  MeetingStatusBadge,
  OverdueBadge,
  SuggestionStatusBadge,
  TaskStatusBadge,
} from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/detail";
import { FOCUS_RING } from "@/components/ui/link-button";
import { PageHeader } from "@/components/ui/page-header";
import {
  getActiveMembership,
  getCurrentUserId,
  requireMember,
  requireUser,
} from "@/lib/auth/session";
import {
  addDays,
  formatDate,
  formatDateTime,
  isOverdue,
  todayInSeoul,
} from "@/lib/dates";
import { fetchWeekSchedules } from "@/lib/schedules/queries";
import { scheduleColor } from "@/lib/schedules/colors";
import {
  groupByDay,
  sundayOf,
  timeLabel,
  weekDays,
} from "@/lib/schedules/week";
import { handlerFilter } from "@/lib/suggestions/handler";
import { createClient } from "@/lib/supabase/server";
import { NotificationBell, type NotificationItem } from "./notification-bell";

export const metadata: Metadata = {
  title: "대시보드",
};

// 모든 요약과 위젯은 RLS로 볼 수 있는 자료만 보여 준다.
export default function DashboardPage(props: PageProps<"/dashboard">) {
  return (
    <div className="space-y-6">
      <Suspense fallback={<DashboardSkeleton />}>
        <DashboardContent searchParams={props.searchParams} />
      </Suspense>
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-4">
      <Skeleton className="h-8 w-64" />
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 3 }, (_, i) => (
          <Skeleton key={i} className="h-64" />
        ))}
      </div>
    </div>
  );
}

const TASK_FIELDS =
  "id, title, status, due_date, department:departments(name), mine:task_assignees()";
const OPEN_SUGGESTION_STATUSES = ["RECEIVED", "IN_REVIEW"] as const;

const NOTIFICATION_TEXT = {
  TASK_CREATED: "새 업무",
  SUGGESTION_SUBMITTED: "새 건의가 접수됐습니다",
  SUGGESTION_ASSIGNED: "건의가 배정됐습니다",
} as const;

// 알림은 회장단·국장에게만 온다(새 업무·새 건의·건의 배정). 제목은 RLS로 볼 수 있을 때만 붙인다.

async function DashboardContent({
  searchParams,
}: {
  searchParams: PageProps<"/dashboard">["searchParams"];
}) {
  await requireUser("/dashboard");
  if (!(await getActiveMembership())) redirect("/");
  const membership = await requireMember("/dashboard");
  const me = (await getCurrentUserId())!;
  const today = todayInSeoul();
  // 내 일정에서 보는 주(그 주 일요일). ?week=날짜 로 다른 주를 연다
  const weekParam = (await searchParams).week;
  const thisSunday = sundayOf(today);
  const sunday =
    typeof weekParam === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(weekParam) &&
    !Number.isNaN(Date.parse(weekParam))
      ? sundayOf(weekParam)
      : thisSunday;
  const supabase = await createClient();
  // 업무·일정 추가와 건의 처리는 국장·회장단만(DB 함수가 다시 검사한다). 국원에게는 버튼·칸을 보이지 않는다
  const isMember = membership.role === "MEMBER";
  const suggestionScope = handlerFilter(membership, me);
  const summaryTasks = () => {
    let query = supabase
      .from("tasks")
      .select(TASK_FIELDS, { count: "exact", head: true })
      .eq("term_id", membership.termId)
      .is("archived_at", null)
      .neq("status", "DONE");
    if (membership.role !== "EXECUTIVE")
      query = query
        .eq("mine.user_id", me)
        .or(`mine.not.is.null,manager_id.eq.${me}`);
    return query;
  };
  const summaryTab = membership.role === "EXECUTIVE" ? "all" : "mine";

  const [
    mine,
    week,
    links,
    meetings,
    suggestions,
    overdue,
    notifications,
    unread,
    dueToday,
    review,
  ] = await Promise.all([
    supabase
      .from("tasks")
      .select(TASK_FIELDS, { count: "exact" })
      .eq("term_id", membership.termId)
      // 내 업무 = 담당자 또는 관리 책임자 (업무 화면과 같은 기준)
      .eq("mine.user_id", me)
      .or(`mine.not.is.null,manager_id.eq.${me}`)
      .neq("status", "DONE")
      .is("archived_at", null)
      .order("due_date", { ascending: true, nullsFirst: false })
      .limit(5),
    fetchWeekSchedules(membership.termId, sunday),
    supabase
      .from("dashboard_links")
      .select("id, name, url, description")
      .eq("is_active", true)
      .order("sort_order")
      .order("name"),
    supabase
      .from("meeting_minutes")
      .select("id, title, status, updated_at")
      .eq("term_id", membership.termId)
      .eq("kind", "MEETING")
      .neq("status", "ARCHIVED")
      .order("updated_at", { ascending: false })
      .limit(1),
    // 건의 처리 화면과 같은 범위(회장단 전체, 국장 자기 국·자신에게 배정) 중 아직 끝나지 않은 건. 국원은 부르지 않는다
    isMember
      ? null
      : (() => {
          const q = supabase
            .from("suggestions")
            .select(
              "id, title, status, created_at, department:departments(name)",
              { count: "exact" },
            )
            .eq("term_id", membership.termId)
            .in("status", OPEN_SUGGESTION_STATUSES)
            .order("created_at", { ascending: false })
            .limit(5);
          return suggestionScope ? q.or(suggestionScope) : q;
        })(),
    summaryTasks().lt("due_date", today),
    isMember
      ? null
      : supabase
          .from("notifications")
          .select(
            "id, kind, created_at, read_at, task:tasks(id, title), suggestion:suggestions(id, title)",
          )
          .order("created_at", { ascending: false })
          .limit(20),
    isMember
      ? null
      : supabase
          .from("notifications")
          .select("id", { count: "exact", head: true })
          .is("read_at", null),
    summaryTasks().eq("due_date", today),
    summaryTasks().eq("status", "REVIEW"),
  ]);

  // 고른 주(일~토). 위에 주간 달력, 아래에 그 주 일정 목록
  const days = weekDays(sunday);
  const weekHref = (d: string) =>
    d === thisSunday ? "/dashboard" : `/dashboard?week=${d}`;
  const byDay = groupByDay(week.data ?? [], days);
  const upcomingDays = days.filter((d) => byDay.get(d)!.length > 0);
  const upcomingCount = upcomingDays.reduce(
    (n, d) => n + byDay.get(d)!.length,
    0,
  );

  const notificationItems: NotificationItem[] = (notifications?.data ?? []).map(
    (item) => {
      const kind = item.kind as keyof typeof NOTIFICATION_TEXT;
      const target = item.task
        ? { title: item.task.title, href: `/tasks/${item.task.id}` }
        : item.suggestion
          ? {
              title: item.suggestion.title,
              href: `/council/suggestions/${item.suggestion.id}`,
            }
          : null;
      return {
        id: item.id,
        text: target
          ? `${NOTIFICATION_TEXT[kind] ?? "알림"}: ${target.title}`
          : (NOTIFICATION_TEXT[kind] ?? "알림"),
        href: target?.href ?? null,
        when: formatDateTime(item.created_at, today),
        unread: item.read_at === null,
      };
    },
  );

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <p className="text-sm text-muted">
          {new Date(`${today}T12:00:00+09:00`).toLocaleDateString("ko-KR", {
            timeZone: "Asia/Seoul",
            month: "long",
            day: "numeric",
            weekday: "long",
          })}
        </p>
        <PageHeader
          icon="home"
          title="대시보드"
          description="오늘 처리할 업무와 예정된 일정을 확인하세요."
          actions={
            !isMember && (
              <NotificationBell
                key={`${unread?.count}:${notificationItems.map((n) => n.id).join()}`}
                items={notificationItems}
                unreadCount={unread?.count ?? 0}
              />
            )
          }
        />
      </div>
      <div
        className="grid grid-cols-2 gap-3 xl:grid-cols-5"
        aria-label="업무 요약"
      >
        {[
          {
            label: "마감 지남",
            icon: "clock" as IconName,
            count: overdue.error ? null : overdue.count,
            href: `/tasks?tab=${summaryTab}&due=overdue`,
            danger: (overdue.count ?? 0) > 0,
          },
          {
            label: "오늘 마감",
            icon: "calendar" as IconName,
            count: dueToday.error ? null : dueToday.count,
            href: `/tasks?tab=${summaryTab}&due=today`,
            danger: false,
          },
          {
            label: "검토 대기",
            icon: "inbox" as IconName,
            count: review.error ? null : review.count,
            href: `/tasks?tab=${summaryTab}&status=REVIEW`,
            danger: false,
          },
          {
            label: "내 업무",
            icon: "tasks" as IconName,
            count: mine.error ? null : mine.count,
            href: "/tasks?tab=mine",
            danger: false,
          },
          ...(suggestions
            ? [
                {
                  label: "처리할 건의",
                  icon: "chat" as IconName,
                  count: suggestions.error ? null : suggestions.count,
                  href: "/council/suggestions",
                  danger: false,
                },
              ]
            : []),
        ].map((item) => (
          <Link
            key={item.label}
            href={item.href}
            className={`rounded-xl border p-4 text-sm transition-shadow hover:shadow-sm ${FOCUS_RING} ${item.danger ? "border-transparent bg-danger-bg text-danger" : "border-zinc-200 bg-surface dark:border-zinc-800"}`}
          >
            <span className="flex items-center gap-2 text-sm font-medium">
              <Icon name={item.icon} />
              {item.label}
            </span>
            <span className="mt-3 block text-2xl font-semibold tabular-nums">
              {item.count ?? "—"}
            </span>
          </Link>
        ))}
      </div>
      {(notifications?.error || unread?.error) && (
        <p role="alert" className="text-sm text-danger">
          알림을 불러오지 못했습니다. 새로고침해 주세요.
        </p>
      )}
      {links.data && links.data.length > 0 && (
        <nav aria-label="바로가기" className="flex flex-wrap gap-2">
          {links.data.map((link) => (
            <a
              key={link.id}
              href={link.url}
              target="_blank"
              rel="noopener noreferrer"
              className={`text-action text-action-secondary px-3 py-2 text-sm ${FOCUS_RING}`}
            >
              {link.name} <span aria-hidden="true">↗</span>
              <span className="sr-only">(새 창)</span>
            </a>
          ))}
        </nav>
      )}
      <div className="grid items-start gap-5 md:grid-cols-2">
        <div className="order-2 space-y-5 md:order-1">
          <Column
            title="내 업무"
            count={mine.count}
            failed={!!mine.error}
            empty={mine.data?.length === 0}
            emptyText="맡은 업무가 없습니다."
            action={
              <Link
                href={isMember ? "/tasks" : "/tasks/new"}
                className={`text-action text-action-primary inline-flex min-h-11 items-center gap-2 px-3 py-2 text-sm font-semibold ${FOCUS_RING}`}
              >
                {isMember ? (
                  "전체 보기"
                ) : (
                  <>
                    <Icon name="plus" />
                    업무 만들기
                  </>
                )}
              </Link>
            }
          >
            {mine.data?.map((task) => (
              <TaskLine key={task.id} task={task} today={today} />
            ))}
          </Column>
          {suggestions && (
            <Column
              title="처리할 건의"
              count={suggestions.count}
              failed={!!suggestions.error}
              empty={suggestions.data?.length === 0}
              emptyText="처리할 건의가 없습니다."
              action={
                <Link
                  href="/council/suggestions"
                  className={`text-sm text-muted ${FOCUS_RING}`}
                >
                  전체 보기
                </Link>
              }
            >
              {suggestions.data?.map((suggestion) => (
                <Card
                  key={suggestion.id}
                  href={`/council/suggestions/${suggestion.id}`}
                  title={suggestion.title}
                  meta={
                    <>
                      <SuggestionStatusBadge status={suggestion.status} />
                      {formatDateTime(suggestion.created_at, today)} ·{" "}
                      {suggestion.department?.name ?? "미배정"}
                    </>
                  }
                />
              ))}
            </Column>
          )}
        </div>
        <div className="order-1 space-y-5 md:order-2">
          <Column
            title="내 일정"
            count={upcomingCount}
            failed={!!week.error}
            empty={upcomingDays.length === 0}
            emptyText={
              sunday === thisSunday
                ? "이번 주에는 일정이 없습니다."
                : "이 주에는 일정이 없습니다."
            }
            top={
              !week.error && (
                <WeekStrip days={days} byDay={byDay} today={today} />
              )
            }
            action={
              <div className="flex items-center gap-1 text-sm text-muted">
                {sunday !== thisSunday && (
                  <Link
                    href="/dashboard"
                    scroll={false}
                    className={`px-2 ${FOCUS_RING}`}
                  >
                    이번 주
                  </Link>
                )}
                <Link
                  href={weekHref(addDays(sunday, -7))}
                  scroll={false}
                  aria-label="지난주"
                  className={`grid size-9 place-items-center rounded-md hover:bg-zinc-100 dark:hover:bg-zinc-800 ${FOCUS_RING}`}
                >
                  <span aria-hidden="true" className="text-lg leading-none">
                    ‹
                  </span>
                </Link>
                <Link
                  href={weekHref(addDays(sunday, 7))}
                  scroll={false}
                  aria-label="다음 주"
                  className={`grid size-9 place-items-center rounded-md hover:bg-zinc-100 dark:hover:bg-zinc-800 ${FOCUS_RING}`}
                >
                  <span aria-hidden="true" className="text-lg leading-none">
                    ›
                  </span>
                </Link>
                <Link href="/schedule" className={`px-2 ${FOCUS_RING}`}>
                  달력
                </Link>
              </div>
            }
          >
            {upcomingDays.flatMap((day) =>
              byDay.get(day)!.map((schedule) => (
                <Card
                  key={`${day}-${schedule.id}`}
                  href={`/schedule?date=${day}`}
                  title={schedule.title}
                  meta={
                    <>
                      <span
                        className={
                          day === today
                            ? "font-semibold text-accent"
                            : day < today
                              ? "text-zinc-400 dark:text-zinc-500"
                              : ""
                        }
                      >
                        {day === today ? "오늘" : formatDate(day, today)}
                      </span>
                      {timeLabel(schedule)}
                      {schedule.location && ` · ${schedule.location}`}
                    </>
                  }
                />
              )),
            )}
          </Column>
        </div>
      </div>
      <section
        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-200 bg-surface px-5 py-4 text-sm dark:border-zinc-800"
        aria-label="최근 회의록"
      >
        {meetings.error ? (
          <p className="text-danger">최근 회의록을 불러오지 못했습니다.</p>
        ) : meetings.data?.[0] ? (
          <Link
            href={`/meetings/${meetings.data[0].id}`}
            className={`flex min-w-0 flex-wrap items-center gap-2 ${FOCUS_RING}`}
          >
            <span className="text-muted">최근 회의록</span>
            <span>{meetings.data[0].title}</span>
            <MeetingStatusBadge status={meetings.data[0].status} />
          </Link>
        ) : (
          <p className="text-muted">볼 수 있는 회의록이 없습니다.</p>
        )}
        <Link href="/meetings" className={`text-muted ${FOCUS_RING}`}>
          회의록 전체 보기
        </Link>
      </section>
    </div>
  );
}

// 이번 주 달력 한 줄: 요일·날짜와 그날 일정(최대 2개, 나머지는 +n). 날짜를 누르면 일정 화면 그날로 간다
const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];
function WeekStrip({
  days,
  byDay,
  today,
}: {
  days: string[];
  byDay: Map<string, { id: string; title: string; color: string | null }[]>;
  today: string;
}) {
  return (
    <ol
      aria-label="이번 주 달력"
      className="grid grid-cols-7 divide-x divide-zinc-200 border-b border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800"
    >
      {days.map((day, i) => {
        const items = byDay.get(day) ?? [];
        const isToday = day === today;
        return (
          <li key={day} className="min-w-0">
            <Link
              href={`/schedule?date=${day}`}
              aria-label={`${Number(day.slice(5, 7))}월 ${Number(day.slice(8))}일 ${WEEKDAYS[i]}요일${isToday ? " (오늘)" : ""}, 일정 ${items.length}개`}
              className={`flex h-full min-h-24 flex-col gap-1 px-1 py-2 hover:bg-zinc-50 dark:hover:bg-zinc-800/60 ${day < today ? "opacity-60" : ""} ${FOCUS_RING}`}
            >
              <span
                className={`text-center text-xs ${i === 0 ? "text-red-600 dark:text-red-400" : i === 6 ? "text-sky-600 dark:text-sky-400" : "text-muted"}`}
              >
                {WEEKDAYS[i]}
              </span>
              <span
                className={`mx-auto flex size-7 items-center justify-center rounded-full text-sm tabular-nums ${isToday ? "bg-accent font-semibold text-on-accent" : ""}`}
              >
                {Number(day.slice(8))}
              </span>
              {items.slice(0, 2).map((s) => (
                <span
                  key={s.id}
                  className={`truncate rounded px-1 text-[11px] leading-5 ${scheduleColor(s.color).chip}`}
                >
                  {s.title}
                </span>
              ))}
              {items.length > 2 && (
                <span className="px-1 text-[11px] text-muted">
                  +{items.length - 2}
                </span>
              )}
            </Link>
          </li>
        );
      })}
    </ol>
  );
}

function Column({
  title,
  count,
  failed,
  empty,
  emptyText,
  action,
  top,
  children,
}: {
  title: string;
  count?: number | null;
  failed: boolean;
  empty: boolean | undefined;
  emptyText: string;
  action?: ReactNode;
  top?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="overflow-hidden rounded-xl border border-zinc-200 bg-surface dark:border-zinc-800">
      <div className="flex items-center justify-between gap-3 border-b border-zinc-200 px-4 py-3 dark:border-zinc-800">
        <h2 className="flex items-center gap-2 font-semibold">
          <Icon
            name={
              title === "내 일정"
                ? "calendar"
                : title === "내 업무"
                  ? "tasks"
                  : "chat"
            }
          />
          {title}{" "}
          {!failed && count != null && (
            <span className="font-normal text-muted">{count}</span>
          )}
        </h2>
        {action}
      </div>
      {top}
      {failed ? (
        <p className="px-4 py-5 text-sm text-danger">
          불러오지 못했습니다. 새로고침해 주세요.
        </p>
      ) : empty ? (
        <p className="px-4 py-5 text-sm text-muted">{emptyText}</p>
      ) : (
        <ul className="divide-y divide-zinc-200 dark:divide-zinc-800">
          {children}
        </ul>
      )}
    </section>
  );
}

function Card({
  href,
  title,
  meta,
}: {
  href: string;
  title: string;
  meta: ReactNode;
}) {
  return (
    <li>
      <Link
        href={href}
        className={`block px-4 py-3 hover:bg-zinc-50 dark:hover:bg-zinc-800 ${FOCUS_RING}`}
      >
        <span className="block text-sm font-medium">{title}</span>
        {meta && (
          <span className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-muted">
            {meta}
          </span>
        )}
      </Link>
    </li>
  );
}

function TaskLine({
  task,
  today,
}: {
  task: {
    id: string;
    title: string;
    status: "TODO" | "IN_PROGRESS" | "REVIEW" | "DONE";
    due_date: string | null;
    department: { name: string } | null;
  };
  today: string;
}) {
  return (
    <Card
      href={`/tasks/${task.id}`}
      title={task.title}
      meta={
        <>
          {task.department && <span>{task.department.name}</span>}
          {task.due_date && <span>{formatDate(task.due_date, today)}</span>}
          <TaskStatusBadge status={task.status} />
          {isOverdue(task.due_date, false, today) && <OverdueBadge />}
        </>
      }
    />
  );
}
