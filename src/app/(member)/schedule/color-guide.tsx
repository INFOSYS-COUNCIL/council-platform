import { DialogButton } from "@/components/ui/dialog-button";
import { SCHEDULE_COLORS, scheduleColor, type ScheduleColor } from "@/lib/schedules/colors";
import { TASK_STATUS_COLORS } from "@/lib/schedules/queries";
import { TASK_STATUS_LABELS, TASK_STATUS_ORDER } from "@/lib/tasks/labels";

// 일정 색을 어떤 일정에 쓰는지 알려 주는 도움말. 기준 문장은 colors.ts의 usage 한곳에서 관리한다.
export function ColorGuideButton({ departments }: { departments: { id: string; name: string; color: string }[] }) {
  return (
    <DialogButton label="색 기준" title="일정 색 기준" icon="palette" kind="dialog" variant="secondary">
      <div className="space-y-6 text-sm">
        <p className="text-zinc-600 dark:text-zinc-400">
          같은 종류의 일정은 같은 색으로 넣어 달력에서 한눈에 구분되게 합니다. 행사·회의처럼 날짜를 함께 알아야 하는 것은 일정으로, 카드뉴스 제작·공지글 작성·장소 예약처럼 담당자가 하는 일은 업무로 만듭니다. 우리가 주최에 들어가면 코랄, 학교·외부 기관이 주최하면 초록입니다.
        </p>
        <ColorList
          title="학생회 전체·회장단·국장단 일정"
          rows={(Object.keys(SCHEDULE_COLORS) as ScheduleColor[]).map((c) => ({
            key: c,
            dot: SCHEDULE_COLORS[c].dot,
            name: SCHEDULE_COLORS[c].label,
            text: SCHEDULE_COLORS[c].usage,
          }))}
        />
        {departments.length > 0 && (
          <ColorList
            title="부서 일정 (부서 색으로 자동)"
            rows={departments.map((d) => ({
              key: d.id,
              dot: scheduleColor(d.color).dot,
              name: scheduleColor(d.color).label,
              text: d.name,
            }))}
          />
        )}
        <ColorList
          title="업무 일정 (자동으로 정해짐)"
          rows={TASK_STATUS_ORDER.map((status) => {
            const c = SCHEDULE_COLORS[TASK_STATUS_COLORS[status]];
            return { key: status, dot: c.dot, name: c.label, text: `업무 상태가 "${TASK_STATUS_LABELS[status]}"인 업무` };
          })}
        />
        <p className="text-zinc-600 dark:text-zinc-400">
          자주 쓰는 종류인데 맞는 색이 없으면 회장단에게 알려 주세요. 기준을 새로 정합니다.
        </p>
      </div>
    </DialogButton>
  );
}

function ColorList({
  title,
  rows,
}: {
  title: string;
  rows: { key: string; dot: string; name: string; text: string }[];
}) {
  return (
    <section className="space-y-2">
      <h3 className="font-semibold">{title}</h3>
      <ul className="divide-y divide-zinc-200 rounded-lg border border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
        {rows.map((r) => (
          <li key={r.key} className="flex items-start gap-2 px-4 py-2">
            <span aria-hidden="true" className={`mt-2 size-3 shrink-0 rounded-full ${r.dot}`} />
            <span className="w-10 shrink-0 font-medium">{r.name}</span>
            <span className="min-w-0 text-zinc-700 dark:text-zinc-300">{r.text}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
