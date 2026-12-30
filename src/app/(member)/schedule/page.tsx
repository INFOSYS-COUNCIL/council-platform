import type { ReactNode } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { Alert } from "@/components/ui/alert";
import { Section, Skeleton } from "@/components/ui/detail";
import { DialogButton } from "@/components/ui/dialog-button";
import { Icon } from "@/components/ui/icon";
import { EmptyState } from "@/components/ui/empty-state";
import { ViewSelect } from "@/components/ui/select-menu";
import { TaskStatusBadge } from "@/components/ui/badge";
import { FOCUS_RING } from "@/components/ui/link-button";
import { PillLink } from "@/components/ui/pagination";
import { PageHeader } from "@/components/ui/page-header";
import {
  ACADEMIC_CALENDAR,
  ACADEMIC_CALENDAR_URL,
} from "@/lib/academic-calendar";
import { getCurrentUserId, requireMember } from "@/lib/auth/session";
import { formatDate, todayInSeoul } from "@/lib/dates";
import { departmentSelectOptions, getTermOrgOptions } from "@/lib/org/options";
import { fetchSchedules, fetchTaskSchedules } from "@/lib/schedules/queries";
import { scheduleColor } from "@/lib/schedules/colors";
import {
  addDays,
  addMonths,
  countByDay,
  groupByDay,
  isCalendarDate,
  isMultiDay,
  sundayOf,
  monthGrid,
  weekBars,
  weekDays,
} from "@/lib/schedules/week";
import { ColorGuideButton } from "./color-guide";
import { NewScheduleForm, ScheduleItem } from "./schedule-parts";
import { MiniMonth, TimeGrid, WEEKDAY_HEADERS } from "./schedule-views";
import { PageSuspense } from "@/components/ui/page-suspense";

export const metadata: Metadata = {
  title: "일정",
};

const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;
const MODES = [
  ["day", "하루", "list"],
  ["timetable", "주간 시간표", "columns"],
  ["week", "주간 목록", "rows"],
  ["month", "월 달력", "grid"],
  ["year", "연 달력", "grid-dense"],
  ["agenda", "월 목록", "agenda"],
] as const;
type Mode = (typeof MODES)[number][0];
type View = "all" | "tasks" | "academic";
// 달(month) 단위로 움직이는 보기. 나머지는 날짜(date) 단위
const BY_MONTH: readonly Mode[] = ["month", "year", "agenda"];
// 한 주에 보여 줄 여러 날 일정 막대 줄 수. 넘치는 것은 날짜 칸의 +N으로 센다
const MAX_LANES = 3;

// 일정. 하루·주간 시간표·주간 목록·월 달력·연 달력·월 목록으로 보고, 분류(학생회 전체·회장단·국장단·국별)로 거른다.
// 전체 일정(행사 같은 일정)과 업무 일정(업무 시작일~마감일), 학사일정(학교 일정) 세 가지로 본다.
// 날짜를 누르면 그 날 일정이 아래에 나온다. 새 일정 추가는 버튼을 눌러야 폼이 열린다.
// 주소: /schedule?mode=month&view=tasks|academic&cat=<분류>&month=YYYY-MM&date=YYYY-MM-DD. 볼 수 있는 일정·업무만 RLS가 돌려준다.
export default function SchedulePage(props: PageProps<"/schedule">) {
  return (
    <PageSuspense fallback={<Skeleton />}>
      <ScheduleContent searchParams={props.searchParams} />
    </PageSuspense>
  );
}

async function ScheduleContent({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const membership = await requireMember("/schedule");
  const me = (await getCurrentUserId())!;
  const params = await searchParams;
  const today = todayInSeoul();
  const selected = isCalendarDate(params.date) ? params.date : today;
  const mode: Mode = MODES.find(([m]) => m === params.mode)?.[0] ?? "month"; // 기본은 월 달력(QA 3차)
  const byMonth = BY_MONTH.includes(mode);
  const month =
    byMonth && typeof params.month === "string" && MONTH.test(params.month)
      ? params.month
      : selected.slice(0, 7);
  const view: View =
    params.view === "tasks" || params.view === "academic" ? params.view : "all";
  const days =
    mode === "month"
      ? monthGrid(month)
      : mode === "agenda"
        ? monthGrid(month).filter((d) => d.startsWith(month))
        : mode === "year"
          ? [`${month.slice(0, 4)}-01-01`, `${month.slice(0, 4)}-12-31`]
          : mode === "day"
            ? [selected]
            : weekDays(sundayOf(selected));
  // 하루 보기는 옆 작은 달력의 점까지 그려서 그 달을 함께 읽는다
  const loaded = mode === "day" ? monthGrid(month) : days;
  const weeks = Array.from({ length: days.length / 7 }, (_, w) =>
    days.slice(w * 7, w * 7 + 7),
  );

  const range = [
    membership.termId,
    loaded[0],
    loaded[loaded.length - 1],
  ] as const;
  const [schedules, tasks, org] = await Promise.all([
    view === "all" ? fetchSchedules(...range) : null,
    view === "tasks" ? fetchTaskSchedules(...range) : null,
    getTermOrgOptions(membership.termId),
  ]);
  const error = schedules?.error ?? tasks?.error;
  const isExecutive = membership.role === "EXECUTIVE";
  // 볼 수 있는 분류만 고를 수 있다(회장단은 모두). 실제 열람은 RLS가 막는다
  const baseAudiences = [
    { value: "COUNCIL", label: "학생회 전체" },
    ...(isExecutive ? [{ value: "EXECUTIVE", label: "회장단" }] : []),
    ...(membership.role !== "MEMBER"
      ? [{ value: "DIRECTOR", label: "국장단" }]
      : []),
  ];
  const audiences = [
    ...baseAudiences,
    ...org.departments
      .filter((d) => isExecutive || d.id === membership.departmentId)
      .map((d) => ({ value: d.id, label: d.name })),
  ];
  // 만들고 고칠 때는 "부서 선택"을 고른 뒤 부서를 여러 개 고른다
  const choices = {
    audiences: [...baseAudiences, { value: "DEPARTMENT", label: "부서 선택" }],
    departments: departmentSelectOptions(org.departments),
    own: isExecutive ? null : membership.departmentId,
  };
  const cat = audiences.find((o) => o.value === params.cat)?.value ?? null;
  const catDepartment = org.departments.find((d) => d.id === cat);
  const scheduleRows = (schedules?.data ?? []).filter(
    (s) => !cat || s.audience === cat || s.department_ids.includes(cat),
  );
  const academic = view === "academic" ? ACADEMIC_CALENDAR : [];
  const data = (
    view === "academic" ? academic : (tasks?.data ?? scheduleRows)
  ) as {
    id: string;
    title: string;
    color?: string | null;
    is_all_day: boolean;
    start_date: string | null;
    end_date: string | null;
    starts_at: string | null;
    ends_at: string | null;
  }[];

  const byDay = groupByDay(data, days);
  const selectedItems = byDay.get(selected) ?? [];
  const selectedSchedules = scheduleRows.filter((x) =>
    selectedItems.some((y) => y.id === x.id),
  );
  const selectedTasks = (tasks?.data ?? []).filter((x) =>
    selectedItems.some((y) => y.id === x.id),
  );
  const selectedAcademic = academic.filter((x) =>
    selectedItems.some((y) => y.id === x.id),
  );
  // 보기·종류·분류를 유지한 주소. 바꿀 것만 넘긴다
  const href = (over: {
    mode?: Mode;
    view?: View;
    cat?: string | null;
    month?: string;
    date?: string;
  }) => {
    const next = { mode, view, cat, ...over };
    const p = new URLSearchParams({ mode: next.mode });
    if (next.view !== "all") p.set("view", next.view);
    if (next.cat) p.set("cat", next.cat);
    if (next.month) p.set("month", next.month);
    if (next.date) p.set("date", next.date);
    return `/schedule?${p}`;
  };
  const dayHref = (day: string) => href({ mode: "day", date: day });
  // 지금 보던 자리(달을 넘겼으면 그 달 1일)
  const anchor = selected.startsWith(mode === "year" ? month.slice(0, 4) : month)
    ? selected
    : `${month}-01`;
  const here = byMonth ? { month, date: selected } : { date: selected };
  const step = (dir: 1 | -1) =>
    byMonth
      ? { month: addMonths(month, dir * (mode === "year" ? 12 : 1)) }
      : { date: addDays(selected, dir * (mode === "day" ? 1 : 7)) };
  const unit =
    mode === "year"
      ? "해"
      : byMonth
        ? "달"
        : mode === "day"
          ? "날"
          : "주";
  const counts = countByDay(data, loaded[0], loaded[loaded.length - 1]);
  // 주간 목록은 일주일을 모두, 월 목록은 일정이 있는 날만
  const listDays =
    mode === "agenda" ? days.filter((d) => byDay.get(d)!.length > 0) : days;
  const canCreate = membership.role !== "MEMBER";
  const [year, monthNo] = month.split("-").map(Number);
  const navLink = (href: string, label: ReactNode, ariaLabel?: string) => (
    <Link
      href={href}
      aria-label={ariaLabel}
      data-tip={ariaLabel}
      className={`text-action inline-flex min-h-12 items-center justify-center px-4 py-2 text-sm font-semibold text-muted ${FOCUS_RING}`}
    >
      {label}
    </Link>
  );

  return (
    <div className="space-y-6">
      <PageHeader
        icon="calendar"
        title="일정"
        actions={
          <>
            <ColorGuideButton departments={org.departments} />
            {canCreate && view === "all" && (
              <DialogButton label="일정 만들기" icon="plus" variant="primary">
                <NewScheduleForm
                  key={`${selected}-${cat}`}
                  defaultDate={selected}
                  choices={choices}
                  audience={catDepartment ? "DEPARTMENT" : (cat ?? "COUNCIL")}
                  departmentIds={catDepartment ? [catDepartment.id] : []}
                />
              </DialogButton>
            )}
          </>
        }
      />
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-200 dark:border-zinc-800">
        <nav
          aria-label="일정 보기"
          className="mb-2 grid w-full grid-cols-3 gap-px overflow-hidden rounded-xl border border-zinc-200 bg-zinc-200 sm:flex sm:w-auto dark:border-zinc-800 dark:bg-zinc-800"
        >
          {MODES.map(([m, label, icon]) => (
            <Link
              key={m}
              href={href({
                mode: m,
                ...(BY_MONTH.includes(m)
                  ? { month, date: selected }
                  : { date: anchor }),
              })}
              aria-current={mode === m ? "page" : undefined}
              aria-label={label}
              title={label}
              className={`flex h-12 items-center justify-center gap-2 text-sm sm:w-11 ${FOCUS_RING} -outline-offset-2 ${mode === m ? "bg-accent-fill text-on-accent" : "bg-surface text-muted hover:text-foreground"}`}
            >
              <Icon name={icon} />
              <span className="sm:hidden">{label}</span>
            </Link>
          ))}
        </nav>
        <div className="flex flex-wrap items-center gap-2 pb-2">
          <nav aria-label="일정 종류" className="flex flex-wrap gap-2">
            <PillLink
              variant="chip"
              href={href({ view: "all", ...here })}
              current={view === "all"}
            >
              전체 일정
            </PillLink>
            <PillLink
              variant="chip"
              href={href({ view: "tasks", ...here })}
              current={view === "tasks"}
            >
              업무일정
            </PillLink>
            <PillLink
              variant="chip"
              href={href({ view: "academic", ...here })}
              current={view === "academic"}
            >
              학사일정
            </PillLink>
          </nav>
          {view === "all" && (
            <ViewSelect
              label="분류"
              icon="filter"
              value={cat ?? "all"}
              options={[
                { value: "all", label: "전체 분류", href: href({ cat: null, ...here }) },
                ...audiences.map((o) => ({
                  ...o,
                  href: href({ cat: o.value, ...here }),
                })),
              ]}
            />
          )}
        </div>
      </div>
      {view === "academic" && (
        <p className="text-sm text-muted">
          한양대학교 2027년 학사일정입니다. 바뀔 수 있으니 중요한 날짜는{" "}
          <a
            href={ACADEMIC_CALENDAR_URL}
            target="_blank"
            rel="noopener noreferrer"
            className={`text-accent underline ${FOCUS_RING}`}
          >
            학교 홈페이지
          </a>
          에서 확인해 주세요.
        </p>
      )}
      {/* 월 제목 바로 밑에 달력을 붙인다. 불러오지 못해도 달력 틀은 보여 준다. */}
      <div
        className={
          mode === "month" || mode === "day"
            ? "grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_320px]"
            : "space-y-6"
        }
      >
        <div className="min-w-0 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2
              className="text-xl font-semibold tracking-tight"
              aria-live="polite"
            >
              {mode === "year"
                ? `${year}년`
                : byMonth
                  ? `${year}년 ${monthNo}월`
                  : mode === "day"
                    ? formatDate(selected, today)
                    : `${formatDate(days[0], today)} – ${formatDate(days[6], today)}`}
            </h2>
            <nav aria-label="기간 이동" className="flex gap-2">
              {navLink(href(step(-1)), <Icon name="chevron-left" />, `이전 ${unit}`)}
              {navLink(href({ date: today }), "오늘")}
              {navLink(href(step(1)), <Icon name="chevron-right" />, `다음 ${unit}`)}
            </nav>
          </div>

          {error && (
            <Alert>일정을 불러오지 못했습니다. 새로고침해 주세요.</Alert>
          )}
          {mode === "month" && (
            <div className="overflow-hidden rounded-xl border border-zinc-200 bg-surface shadow-sm dark:border-zinc-800">
              <div
                className="grid grid-cols-7 border-b border-zinc-200 bg-zinc-50 text-center text-xs font-medium text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400"
                aria-hidden="true"
              >
                {WEEKDAY_HEADERS.map((w) => (
                  <div key={w} className="py-2">
                    {w}
                  </div>
                ))}
              </div>
              {/* 주마다 한 줄. 여러 날 일정은 이어진 막대(겹치면 아래 줄), 하루 일정은 그 날 칸 안에 */}
              <ol>
                {weeks.map((week) => {
                  const { bars, lanes } = weekBars(data, week);
                  const shownLanes = Math.min(lanes, MAX_LANES);
                  return (
                    <li
                      key={week[0]}
                      className="grid grid-cols-7 border-b border-zinc-200 [--head:28px] [--lane:8px] last:border-b-0 sm:[--head:30px] sm:[--lane:20px] dark:border-zinc-800"
                      style={{
                        gridTemplateRows: `var(--head) repeat(${shownLanes}, var(--lane)) 1fr`,
                      }}
                    >
                      {week.map((day, i) => {
                        const items = byDay.get(day)!;
                        const singles = items.filter((x) => !isMultiDay(x));
                        // 막대 줄이 넘쳐 숨긴 여러 날 일정도 +N에 센다
                        const hiddenBars = bars.filter(
                          (b) =>
                            b.lane >= MAX_LANES &&
                            b.col <= i &&
                            i < b.col + b.span,
                        ).length;
                        const more =
                          Math.max(0, singles.length - 2) + hiddenBars;
                        const inMonth = day.startsWith(month);
                        const isSelected = day === selected;
                        const isToday = day === today;
                        return (
                          <Link
                            key={day}
                            href={href({ month, date: day })}
                            scroll={false}
                            aria-current={isSelected ? "date" : undefined}
                            aria-label={`${formatDate(day, today)}${isToday ? " 오늘" : ""}, 일정 ${items.length}개`}
                            style={{ gridColumn: i + 1, gridRow: "1 / -1" }}
                            className={`flex min-h-16 min-w-0 flex-col gap-0 border-r border-zinc-200 p-2 text-left last:border-r-0 sm:min-h-24 sm:p-2 dark:border-zinc-800 ${FOCUS_RING} -outline-offset-2 ${
                              isSelected
                                ? "bg-coral-50 dark:bg-coral-900/30"
                                : "hover:bg-zinc-50 dark:hover:bg-zinc-900"
                            } ${inMonth ? "" : "opacity-45"}`}
                          >
                            <span
                              className={`grid size-6 shrink-0 place-items-center rounded-full text-xs font-medium ${
                                isToday
                                  ? "bg-accent-fill text-on-accent"
                                  : ""
                              }`}
                            >
                              {Number(day.slice(8))}
                            </span>
                            {/* 막대가 차지하는 높이만큼 비워 둔다 */}
                            <span
                              aria-hidden="true"
                              className="shrink-0"
                              style={{
                                height: `calc(var(--lane) * ${shownLanes})`,
                              }}
                            />
                            {/* 넓은 화면: 제목 두 개까지, 좁은 화면: 점 */}
                            <span className="hidden min-w-0 space-y-0 sm:block">
                              {singles.slice(0, 2).map((x) => (
                                <span
                                  key={x.id}
                                  className={`block truncate rounded px-2 text-[11px] leading-4 ${scheduleColor(x.color).chip}`}
                                >
                                  {x.title}
                                </span>
                              ))}
                              {more > 0 && (
                                <span className="block text-[11px] text-zinc-600 dark:text-zinc-400">
                                  +{more}
                                </span>
                              )}
                            </span>
                            {singles.length > 0 && (
                              <span
                                className="flex gap-0 px-2 sm:hidden"
                                aria-hidden="true"
                              >
                                {singles.slice(0, 3).map((x) => (
                                  <span
                                    key={x.id}
                                    className={`size-1.5 rounded-full ${scheduleColor(x.color).dot}`}
                                  />
                                ))}
                              </span>
                            )}
                          </Link>
                        );
                      })}
                      {/* 막대는 보이기만 한다. 누르면 아래 날짜 칸이 눌린다(pointer-events-none). 읽기는 날짜 칸의 개수와 아래 목록이 맡는다 */}
                      {bars
                        .filter((b) => b.lane < MAX_LANES)
                        .map((b) => (
                          <span
                            key={`${b.item.id}-${week[0]}`}
                            aria-hidden="true"
                            title={b.item.title}
                            style={{
                              gridColumn: `${b.col + 1} / span ${b.span}`,
                              gridRow: b.lane + 2,
                            }}
                            className={`pointer-events-none z-10 my-px truncate px-2 text-[11px] leading-[18px] font-medium ${scheduleColor(b.item.color).chip} ${
                              b.fromPrev ? "rounded-l-none" : "ml-2 rounded-l"
                            } ${b.toNext ? "rounded-r-none" : "mr-2 rounded-r"}`}
                          >
                            <span className="hidden sm:inline">
                              {b.item.title}
                            </span>
                          </span>
                        ))}
                    </li>
                  );
                })}
              </ol>
            </div>
          )}
          {(mode === "day" || mode === "timetable") && (
            <TimeGrid
              days={days}
              items={data}
              selected={selected}
              today={today}
              hrefFor={(day) => href({ date: day })}
            />
          )}
          {mode === "year" && (
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
              {Array.from({ length: 12 }, (_, i) => {
                const m = `${month.slice(0, 4)}-${String(i + 1).padStart(2, "0")}`;
                return (
                  <li
                    key={m}
                    className="space-y-2 rounded-xl border border-zinc-200 bg-surface p-4 shadow-sm dark:border-zinc-800"
                  >
                    <h3 className="text-center text-sm font-semibold">
                      <Link
                        href={href({ mode: "month", month: m })}
                        prefetch={false}
                        className={`rounded px-2 py-2 ${FOCUS_RING}`}
                      >
                        {i + 1}월
                      </Link>
                    </h3>
                    <MiniMonth
                      month={m}
                      counts={counts}
                      selected={selected}
                      today={today}
                      hrefFor={dayHref}
                    />
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {mode === "agenda" && !error && listDays.length === 0 && (
          <EmptyState
            title={
              view === "tasks"
                ? "이 달에 업무일정이 없습니다"
                : view === "academic"
                  ? "이 달에 학사일정이 없습니다"
                  : "이 달에 등록된 일정이 없습니다"
            }
            description={
              cat ? "다른 분류나 다른 달을 골라 보세요." : "다른 달을 골라 보세요."
            }
          />
        )}
        {(mode === "week" || mode === "agenda") && !error && (
          <div className="space-y-6">
            {listDays.map((day) => {
              const ids = new Set(
                (byDay.get(day) ?? []).map((item) => item.id),
              );
              return (
                <Section
                  key={day}
                  title={`${day === today ? "오늘 · " : ""}${formatDate(day, today)}`}
                >
                  {ids.size === 0 ? (
                    <p className="rounded-lg border border-dashed border-zinc-200 px-4 py-4 text-sm text-muted dark:border-zinc-800">
                      {day === today ? "오늘은" : "이날은"} 일정이 없어요.
                    </p>
                  ) : (
                    <ul className="space-y-2">
                      {scheduleRows
                        .filter((item) => ids.has(item.id))
                        .map((schedule) => (
                          <ScheduleItem
                            key={schedule.id}
                            s={schedule}
                            choices={choices}
                            canManage={
                              isExecutive ||
                              (membership.role === "DIRECTOR" &&
                                schedule.created_by === me)
                            }
                          />
                        ))}
                      {(tasks?.data ?? [])
                        .filter((item) => ids.has(item.id))
                        .map((task) => (
                          <li key={task.id}>
                            <Link
                              href={`/tasks/${task.id}`}
                              className={`flex items-center justify-between gap-2 rounded-xl border border-zinc-200 bg-surface px-4 py-4 dark:border-zinc-800 ${FOCUS_RING}`}
                            >
                              <span className="text-sm text-muted">종일</span>
                              <span className="min-w-0 flex-1">
                                {task.title}
                              </span>
                              <TaskStatusBadge status={task.status} />
                            </Link>
                          </li>
                        ))}
                      {academic
                        .filter((item) => ids.has(item.id))
                        .map((item) => (
                          <AcademicItem key={item.id} item={item} today={today} />
                        ))}
                    </ul>
                  )}
                </Section>
              );
            })}
          </div>
        )}
        {(mode === "month" || mode === "day" || mode === "timetable") && (
          <aside className="workspace-panel min-w-0 space-y-4 p-4 xl:sticky xl:top-6">
            {mode === "day" && (
              <div className="space-y-2 border-b border-zinc-200 pb-4 dark:border-zinc-800">
                <div className="flex items-center justify-between">
                  {navLink(
                    href({ date: `${addMonths(month, -1)}-01` }),
                    <Icon name="chevron-left" />,
                    "이전 달",
                  )}
                  <span className="text-sm font-semibold">
                    {year}년 {monthNo}월
                  </span>
                  {navLink(
                    href({ date: `${addMonths(month, 1)}-01` }),
                    <Icon name="chevron-right" />,
                    "다음 달",
                  )}
                </div>
                <MiniMonth
                  month={month}
                  counts={counts}
                  selected={selected}
                  today={today}
                  hrefFor={dayHref}
                />
              </div>
            )}
            <Section
              title={`${formatDate(selected, today)}${selected === today ? " · 오늘" : ""}`}
            >
              {selectedItems.length === 0 ? (
                <p className="text-sm text-zinc-600 dark:text-zinc-400">
                  {view === "tasks" ? "업무 없음" : "일정 없음"}
                </p>
              ) : (
                <ul className="space-y-2">
                  {selectedSchedules.map((s) => (
                    <ScheduleItem
                      key={s.id}
                      s={s}
                      choices={choices}
                      canManage={
                        isExecutive ||
                        (membership.role === "DIRECTOR" && s.created_by === me)
                      }
                    />
                  ))}
                  {selectedTasks.map((t) => (
                    <li key={t.id}>
                      <Link
                        href={`/tasks/${t.id}`}
                        className={`flex items-center justify-between gap-2 rounded-md border border-zinc-200 bg-surface px-4 py-2 hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:bg-zinc-800 ${FOCUS_RING}`}
                      >
                        <span className="min-w-0">
                          <span className="block truncate font-medium">
                            {t.title}
                          </span>
                          <span className="block text-sm text-zinc-600 dark:text-zinc-400">
                            {t.start_date === t.end_date
                              ? formatDate(t.start_date!, today)
                              : `${formatDate(t.start_date!, today)} ~ ${formatDate(t.end_date!, today)}`}
                          </span>
                        </span>
                        <TaskStatusBadge status={t.status} />
                      </Link>
                    </li>
                  ))}
                  {selectedAcademic.map((item) => (
                    <AcademicItem key={item.id} item={item} today={today} />
                  ))}
                </ul>
              )}
            </Section>
          </aside>
        )}
      </div>
    </div>
  );
}

function AcademicItem({
  item,
  today,
}: {
  item: (typeof ACADEMIC_CALENDAR)[number];
  today: string;
}) {
  return (
    <li className="rounded-xl border border-zinc-200 bg-surface px-4 py-2 dark:border-zinc-800">
      <p className="font-medium">{item.title}</p>
      <p className="text-sm text-muted">
        {formatDate(item.start_date, today)}
        {item.end_date !== item.start_date &&
          ` ~ ${formatDate(item.end_date, today)}`}
      </p>
    </li>
  );
}
