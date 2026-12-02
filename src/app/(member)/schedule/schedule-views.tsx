import Link from "next/link";
import { FOCUS_RING } from "@/components/ui/link-button";
import { formatDate } from "@/lib/dates";
import { scheduleColor } from "@/lib/schedules/colors";
import {
  groupByDay,
  monthGrid,
  timeBlocks,
  timeLabel,
  type ScheduleTime,
} from "@/lib/schedules/week";

// /schedule의 시간표(하루·주간)와 작은 달력(연 달력·하루 보기 옆). 색·테두리는 월 달력과 같다.

export const WEEKDAY_HEADERS = ["일", "월", "화", "수", "목", "금", "토"];

type Item = ScheduleTime & { id: string; title: string; color?: string | null };

const HOUR_HEIGHT = 48;
// 기본으로 보이는 시간대. 이보다 이르거나 늦은 일정이 있으면 그만큼 늘린다
const FIRST_HOUR = 7;
const LAST_HOUR = 22;

export function TimeGrid({
  days,
  items,
  selected,
  today,
  hrefFor,
}: {
  days: string[];
  items: Item[];
  selected: string;
  today: string;
  hrefFor: (day: string) => string;
}) {
  const byDay = groupByDay(items, days);
  const blocks = days.map((day) => timeBlocks(items, day));
  const first = Math.min(
    FIRST_HOUR,
    ...blocks.flat().map((b) => Math.floor(b.start / 60)),
  );
  const last = Math.max(
    LAST_HOUR,
    ...blocks.flat().map((b) => Math.ceil(b.end / 60)),
  );
  const hours = Array.from({ length: last - first }, (_, i) => first + i);
  const columns = {
    gridTemplateColumns: `4rem repeat(${days.length}, minmax(0, 1fr))`,
  };
  const border = "border-zinc-200 dark:border-zinc-800";
  return (
    <div
      role="region"
      aria-label="시간표"
      tabIndex={0}
      className={`overflow-x-auto rounded-xl border bg-surface shadow-sm ${border} ${FOCUS_RING}`}
    >
      <div className={days.length > 1 ? "min-w-[640px]" : ""}>
        <div
          className={`grid border-b bg-zinc-50 text-xs dark:bg-zinc-900 ${border}`}
          style={columns}
        >
          <span />
          {days.map((day) => (
            <Link
              key={day}
              href={hrefFor(day)}
              prefetch={false}
              scroll={false}
              aria-current={day === selected ? "date" : undefined}
              aria-label={`${formatDate(day, today)}${day === today ? " 오늘" : ""}, 일정 ${byDay.get(day)!.length}개`}
              className={`flex items-center justify-center gap-1.5 border-l py-2 text-zinc-600 dark:text-zinc-400 ${border} ${FOCUS_RING} -outline-offset-2 ${day === selected ? "bg-coral-50 dark:bg-coral-900/30" : ""}`}
            >
              {WEEKDAY_HEADERS[new Date(`${day}T00:00:00Z`).getUTCDay()]}
              <span
                className={`grid size-6 place-items-center rounded-full font-medium ${day === today ? "bg-coral-700 text-white dark:bg-coral-400 dark:text-zinc-950" : "text-foreground"}`}
              >
                {Number(day.slice(8))}
              </span>
            </Link>
          ))}
        </div>
        <div className={`grid border-b ${border}`} style={columns}>
          <span className="py-1 pr-2 text-right text-xs text-muted">종일</span>
          {days.map((day) => (
            <div
              key={day}
              className={`min-h-7 min-w-0 space-y-0.5 border-l p-0.5 ${border}`}
            >
              {byDay
                .get(day)!
                .filter((s) => s.is_all_day)
                .map((s) => (
                  <Link
                    key={s.id}
                    href={hrefFor(day)}
                    prefetch={false}
                    scroll={false}
                    title={s.title}
                    className={`block truncate rounded px-1 text-[11px] leading-5 ${scheduleColor(s.color).chip} ${FOCUS_RING}`}
                  >
                    {s.title}
                  </Link>
                ))}
            </div>
          ))}
        </div>
        <div className="grid" style={columns}>
          <div aria-hidden="true">
            {hours.map((h) => (
              <div
                key={h}
                className="pr-2 text-right text-xs text-muted"
                style={{ height: HOUR_HEIGHT }}
              >
                {h < 12 ? "오전" : "오후"} {h % 12 || 12}시
              </div>
            ))}
          </div>
          {days.map((day, i) => (
            <div key={day} className={`relative border-l ${border}`}>
              {hours.map((h) => (
                <div
                  key={h}
                  aria-hidden="true"
                  className={`border-b ${border}`}
                  style={{ height: HOUR_HEIGHT }}
                >
                  <div
                    className={`h-1/2 border-b border-dashed ${border}`}
                  />
                </div>
              ))}
              {blocks[i].map((b) => (
                <Link
                  key={b.item.id}
                  href={hrefFor(day)}
                  prefetch={false}
                  scroll={false}
                  title={`${timeLabel(b.item)} ${b.item.title}`}
                  className={`absolute overflow-hidden rounded border border-surface px-1 text-[11px] leading-4 ${scheduleColor(b.item.color).chip} ${FOCUS_RING}`}
                  style={{
                    top: ((b.start - first * 60) / 60) * HOUR_HEIGHT,
                    height: ((b.end - b.start) / 60) * HOUR_HEIGHT,
                    left: `${(b.lane / b.lanes) * 100}%`,
                    width: `${100 / b.lanes}%`,
                  }}
                >
                  <span className="block truncate font-medium">
                    {b.item.title}
                  </span>
                  <span className="block truncate">{timeLabel(b.item)}</span>
                </Link>
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// 한 달 작은 달력. 일정이 있는 날은 점을 찍는다
export function MiniMonth({
  month,
  counts,
  selected,
  today,
  hrefFor,
}: {
  month: string;
  counts: Map<string, number>;
  selected: string;
  today: string;
  hrefFor: (day: string) => string;
}) {
  return (
    <div className="grid grid-cols-7 gap-y-1 text-center text-xs">
      {WEEKDAY_HEADERS.map((w) => (
        <span key={w} aria-hidden="true" className="py-1 text-muted">
          {w}
        </span>
      ))}
      {monthGrid(month).map((day) =>
        day.startsWith(month) ? (
          <Link
            key={day}
            href={hrefFor(day)}
            prefetch={false}
            scroll={false}
            aria-current={day === selected ? "date" : undefined}
            aria-label={`${formatDate(day, today)}${day === today ? " 오늘" : ""}, 일정 ${counts.get(day) ?? 0}개`}
            className={`mx-auto flex size-9 flex-col items-center justify-center rounded-full ${FOCUS_RING} ${
              day === today
                ? "bg-coral-700 font-medium text-white dark:bg-coral-400 dark:text-zinc-950"
                : day === selected
                  ? "bg-coral-50 font-medium dark:bg-coral-900/30"
                  : "hover:bg-zinc-100 dark:hover:bg-zinc-800"
            }`}
          >
            {Number(day.slice(8))}
            <span
              aria-hidden="true"
              className={`size-1 rounded-full ${counts.has(day) ? (day === today ? "bg-current" : "bg-coral-500") : ""}`}
            />
          </Link>
        ) : (
          <span key={day} />
        ),
      )}
    </div>
  );
}
