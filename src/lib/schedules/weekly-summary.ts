import { isoToSeoulLocal } from "@/lib/dates";
import { addDays, scheduleDateRange, sundayOf, type ScheduleTime } from "./week";

type SummaryTask = {
  title: string;
  due_date: string | null;
  department: { name: string } | null;
  assignees: { profile: { display_name: string | null } | null }[];
};
type SummarySchedule = ScheduleTime & {
  title: string;
  location: string | null;
  audience: string;
  event_id: string | null;
  department_ids: string[];
};

// "2026-12-27" → "12/27(일)"
function shortDate(date: string): string {
  const [, m, d] = date.split("-").map(Number);
  return `${m}/${d}(${"일월화수목금토"[new Date(`${date}T00:00:00Z`).getUTCDay()]})`;
}

function taskLine(task: SummaryTask): string {
  // 카톡방에 이메일이 나가지 않게 이름만 쓴다
  const names = task.assignees.flatMap((a) => a.profile?.display_name || []);
  const who =
    names.join(", ") || (task.assignees.length ? "이름 미등록" : "담당자 없음");
  return `- ${[task.title, task.department?.name, who, `${shortDate(task.due_date!)}까지`].filter(Boolean).join(" / ")}`;
}

function scheduleLine(s: SummarySchedule): string {
  const [from, to] = scheduleDateRange(s);
  const when =
    from !== to
      ? `${shortDate(from)}~${shortDate(to)}`
      : s.is_all_day
        ? shortDate(from)
        : `${shortDate(from)} ${isoToSeoulLocal(s.starts_at).slice(11)}`;
  return `- ${when} ${s.title}${s.location ? ` (${s.location})` : ""}`;
}

// 카톡방에 붙여 넣을 한 주(일~토) 요약. tasks는 끝나지 않은 업무만 받는다.
// 일정은 학생회 전체 일정만 싣고, departmentId를 주면(국장) 그 국 일정도 싣는다.
export function weeklySummary({
  sunday,
  today,
  tasks,
  schedules,
  departmentId,
}: {
  sunday: string;
  today: string;
  tasks: SummaryTask[];
  schedules: SummarySchedule[];
  departmentId: string | null;
}): string {
  const saturday = addDays(sunday, 6);
  const thisSunday = sundayOf(today);
  const week =
    sunday === thisSunday
      ? "이번 주"
      : sunday === addDays(thisSunday, 7)
        ? "다음 주"
        : "이 주";
  const due = tasks
    .filter((t) => t.due_date)
    .sort((a, b) => a.due_date!.localeCompare(b.due_date!));
  const start = (s: SummarySchedule) =>
    s.is_all_day ? s.start_date! : isoToSeoulLocal(s.starts_at);
  const shared = schedules
    .filter(
      (s) =>
        // 행사에 딸린 일정은 행사 공개 범위를 따라 볼 수 없는 사람이 있을 수 있어 뺀다
        !s.event_id &&
        (s.audience === "COUNCIL" ||
          (s.audience === "DEPARTMENT" &&
            departmentId !== null &&
            s.department_ids.includes(departmentId))),
    )
    .sort((a, b) => start(a).localeCompare(start(b)));

  const sections = [
    ["마감 지난 업무", due.filter((t) => t.due_date! < today).map(taskLine)],
    [
      `${week} 마감`,
      due
        .filter(
          (t) =>
            t.due_date! >= today &&
            t.due_date! >= sunday &&
            t.due_date! <= saturday,
        )
        .map(taskLine),
    ],
    [`${week} 일정`, shared.map(scheduleLine)],
  ] as const;
  const body = sections
    .filter(([, lines]) => lines.length > 0)
    .map(([title, lines]) => `■ ${title} ${lines.length}건\n${lines.join("\n")}`);
  return [
    `[학생회 주간 요약] ${shortDate(sunday)} ~ ${shortDate(saturday)}`,
    ...(body.length ? body : ["마감 업무와 일정이 없습니다."]),
  ].join("\n\n");
}
