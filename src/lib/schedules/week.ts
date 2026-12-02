import { isoToSeoulLocal } from "@/lib/dates";

// 일정 화면의 한 주(일~토, 한국 날짜) 계산. 날짜는 "YYYY-MM-DD" 문자열로 다룬다.

export function isCalendarDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function sundayOf(date: string): string {
  return addDays(date, -new Date(`${date}T00:00:00Z`).getUTCDay());
}

export function weekDays(sunday: string): string[] {
  return Array.from({ length: 7 }, (_, i) => addDays(sunday, i));
}

export { addDays };

// 달력 한 장: "YYYY-MM"이 들어 있는 6주(42일), 일요일부터
export function monthGrid(month: string): string[] {
  const sunday = sundayOf(`${month}-01`);
  return Array.from({ length: 42 }, (_, i) => addDays(sunday, i));
}

// "YYYY-MM"에 달 수를 더한다
export function addMonths(month: string, months: number): string {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + months, 1));
  return d.toISOString().slice(0, 7);
}

export type ScheduleTime = {
  is_all_day: boolean;
  start_date: string | null;
  end_date: string | null;
  starts_at: string | null;
  ends_at: string | null;
};

// 일정이 걸쳐 있는 한국 날짜 범위 [시작, 끝]
export function scheduleDateRange(s: ScheduleTime): [string, string] {
  if (s.is_all_day) return [s.start_date!, s.end_date!];
  return [isoToSeoulLocal(s.starts_at).slice(0, 10), isoToSeoulLocal(s.ends_at).slice(0, 10)];
}

// 날짜별로 그 날에 걸친 일정을 모은다. 종일 일정을 먼저, 그다음 시작 시각순
export function groupByDay<T extends ScheduleTime>(schedules: T[], days: string[]): Map<string, T[]> {
  const sorted = [...schedules].sort(
    (a, b) => Number(b.is_all_day) - Number(a.is_all_day) || (a.starts_at ?? "").localeCompare(b.starts_at ?? ""),
  );
  return new Map(
    days.map((day) => [
      day,
      sorted.filter((s) => {
        const [from, to] = scheduleDateRange(s);
        return from <= day && day <= to;
      }),
    ]),
  );
}

// "종일" 또는 "18:00–19:30"
export function timeLabel(s: ScheduleTime): string {
  if (s.is_all_day) return "종일";
  return `${isoToSeoulLocal(s.starts_at).slice(11)}–${isoToSeoulLocal(s.ends_at).slice(11)}`;
}

// 여러 날에 걸친 일정(시작일 ≠ 종료일)을 한 주 안에서 이어진 막대로 놓는다.
// 겹치지 않게 줄(lane)을 나눈다: 먼저 시작하는 것, 같은 날이면 긴 것부터 비어 있는 가장 위 줄에 둔다.
// col은 그 주에서 0(일)~6(토), span은 그 주 안에서 걸친 날 수. 주를 넘어가면 다음 주에 다시 놓인다.
export type WeekBar<T> = { item: T; col: number; span: number; lane: number; fromPrev: boolean; toNext: boolean; };

export function isMultiDay(s: ScheduleTime): boolean {
  const [from, to] = scheduleDateRange(s);
  return from !== to;
}

export function weekBars<T extends ScheduleTime>(schedules: T[], week: string[]): { bars: WeekBar<T>[]; lanes: number; } {
  const first = week[0];
  const last = week[week.length - 1];
  const spans = schedules
    .filter(isMultiDay)
    .map((item) => {
      const [from, to] = scheduleDateRange(item);
      return { item, from, to };
    })
    .filter(({ from, to }) => from <= last && to >= first)
    .map(({ item, from, to }) => {
      const col = from < first ? 0 : week.indexOf(from);
      const end = to > last ? week.length - 1 : week.indexOf(to);
      return { item, col, span: end - col + 1, fromPrev: from < first, toNext: to > last };
    })
    .sort((a, b) => a.col - b.col || b.span - a.span);

  const taken: boolean[][] = []; // taken[lane][col]
  const bars = spans.map((s) => {
    let lane = 0;
    while (taken[lane]?.slice(s.col, s.col + s.span).some(Boolean)) lane++;
    taken[lane] ??= Array(week.length).fill(false);
    for (let c = s.col; c < s.col + s.span; c++) taken[lane][c] = true;
    return { ...s, lane };
  });
  return { bars, lanes: taken.length };
}

// 일정이 걸친 날마다 개수(연 달력·작은 달력의 점). 범위 밖 날짜는 세지 않는다
export function countByDay(schedules: ScheduleTime[], first: string, last: string): Map<string, number> {
  const counts = new Map<string, number>();
  for (const s of schedules) {
    const [from, to] = scheduleDateRange(s);
    for (let day = from < first ? first : from; day <= to && day <= last; day = addDays(day, 1)) {
      counts.set(day, (counts.get(day) ?? 0) + 1);
    }
  }
  return counts;
}

// 하루 시간표에 놓을 일정: 그날 0시부터 분 단위 [start, end]. 자정을 넘는 일정은 그날 몫만 자른다.
// 겹치는 일정은 나란히 놓는다: lane번째 칸, 함께 겹친 묶음은 lanes칸으로 나눈다.
export type TimeBlock<T> = { item: T; start: number; end: number; lane: number; lanes: number };
const DAY_MINUTES = 24 * 60;
// 짧은 일정도 제목이 보일 만큼은 자리를 차지한다
const MIN_BLOCK = 30;

export function timeBlocks<T extends ScheduleTime>(schedules: T[], day: string): TimeBlock<T>[] {
  const minutes = (local: string) => Number(local.slice(11, 13)) * 60 + Number(local.slice(14, 16));
  const items = schedules
    .filter((s) => !s.is_all_day)
    .flatMap((item) => {
      const [from, to] = [isoToSeoulLocal(item.starts_at), isoToSeoulLocal(item.ends_at)];
      const continued = from.slice(0, 10) < day;
      if (from.slice(0, 10) > day || to.slice(0, 10) < day) return [];
      const start = continued ? 0 : minutes(from);
      const end = to.slice(0, 10) > day ? DAY_MINUTES : minutes(to);
      // 어제 시작해 오늘 0시 정각에 끝난 일정은 오늘 몫이 없다
      return continued && end === 0 ? [] : [{ item, start, end: Math.max(end, Math.min(start + MIN_BLOCK, DAY_MINUTES)) }];
    })
    .sort((a, b) => a.start - b.start || b.end - a.end);

  const out: TimeBlock<T>[] = [];
  let group: TimeBlock<T>[] = [];
  let groupEnd = -1;
  const closeGroup = () => {
    const lanes = Math.max(0, ...group.map((b) => b.lane + 1));
    group.forEach((b) => (b.lanes = lanes));
    out.push(...group);
    group = [];
  };
  for (const b of items) {
    if (b.start >= groupEnd) closeGroup();
    let lane = 0;
    while (group.some((g) => g.lane === lane && g.end > b.start)) lane++;
    group.push({ ...b, lane, lanes: 1 });
    groupEnd = Math.max(groupEnd, b.end);
  }
  closeGroup();
  return out;
}
