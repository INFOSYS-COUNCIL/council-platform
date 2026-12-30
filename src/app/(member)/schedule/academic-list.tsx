import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { SecondaryLinkButton } from "@/components/ui/link-button";
import {
  ACADEMIC_CALENDAR_URL,
  splitAcademicCalendar,
} from "@/lib/academic-calendar";
import { formatDate } from "@/lib/dates";

// 일정 화면의 "학사일정" 탭. 남은 일정을 달별로 보이고 지난 일정은 접어 둔다
export function AcademicList({ today }: { today: string }) {
  const { past, upcoming } = splitAcademicCalendar(today);
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted">
          한양대학교 학사일정입니다. 바뀔 수 있으니 중요한 날짜는 학교
          홈페이지에서 확인해 주세요.
        </p>
        <SecondaryLinkButton
          href={ACADEMIC_CALENDAR_URL}
          target="_blank"
          rel="noopener noreferrer"
        >
          학교 홈페이지에서 보기
        </SecondaryLinkButton>
      </div>
      {upcoming.length === 0 ? (
        <EmptyState
          title="남은 학사일정이 없습니다"
          description="새 학년도 일정은 학교 홈페이지에서 확인해 주세요."
        />
      ) : (
        <Months months={upcoming} today={today} />
      )}
      {past.length > 0 && (
        <details>
          <summary className="flex min-h-12 cursor-pointer items-center text-sm font-medium">
            지난 일정 보기
          </summary>
          <div className="mt-2">
            <Months months={past} today={today} />
          </div>
        </details>
      )}
    </div>
  );
}

function Months({
  months,
  today,
}: {
  months: ReturnType<typeof splitAcademicCalendar>["upcoming"];
  today: string;
}) {
  return (
    <div className="space-y-6">
      {months.map(({ month, items }) => (
        <section key={month} aria-labelledby={`m-${month}`}>
          <h2 id={`m-${month}`} className="mb-2 text-lg font-semibold">
            {month.slice(0, 4)}년 {Number(month.slice(5))}월
          </h2>
          <ul className="divide-y divide-zinc-200 rounded-xl border border-zinc-200 bg-surface dark:divide-zinc-800 dark:border-zinc-800">
            {items.map((e) => (
              <li
                key={e.start + e.title}
                className="flex flex-col gap-x-6 gap-y-1 p-4 sm:flex-row sm:items-center"
              >
                <p className="shrink-0 text-sm text-muted tabular-nums sm:w-64">
                  {formatDate(e.start, month)}
                  {e.end !== e.start && ` ~ ${formatDate(e.end, month)}`}
                </p>
                <p className="flex flex-wrap items-center gap-2 font-medium">
                  {e.title}
                  {e.start <= today && today <= e.end && (
                    <Badge tone="success">진행 중</Badge>
                  )}
                </p>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
