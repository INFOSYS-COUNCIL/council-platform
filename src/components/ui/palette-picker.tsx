import { SCHEDULE_COLORS, type ScheduleColor } from "@/lib/schedules/colors";

// 일정·부서가 함께 쓰는 여덟 색 고르기. 폼에는 name=<색 이름>으로 보낸다.
export function PalettePicker({
  legend,
  name = "color",
  defaultValue,
  showUsage = false,
  none,
}: {
  legend: string;
  name?: string;
  defaultValue: string;
  showUsage?: boolean; // 어떤 일정에 쓰는 색인지도 알려 준다(일정 폼)
  none?: string; // "기본색"처럼 색을 고르지 않는 칸의 이름. 빈 값으로 보낸다
}) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-medium">{legend}</legend>
      <div className="flex flex-wrap items-center gap-2">
        {none && (
          <label className="cursor-pointer">
            <input type="radio" name={name} value="" defaultChecked={!defaultValue} className="peer sr-only" />
            <span className="inline-flex h-8 items-center rounded-full border border-border-input px-4 text-sm ring-offset-2 ring-offset-surface peer-checked:ring-2 peer-checked:ring-zinc-900 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-4 peer-focus-visible:outline-accent dark:peer-checked:ring-zinc-100">
              {none}
            </span>
          </label>
        )}
        {(Object.keys(SCHEDULE_COLORS) as ScheduleColor[]).map((c) => {
          const label = showUsage ? `${SCHEDULE_COLORS[c].label}: ${SCHEDULE_COLORS[c].usage}` : SCHEDULE_COLORS[c].label;
          return (
            <label key={c} className="cursor-pointer" title={label}>
              <input type="radio" name={name} value={c} defaultChecked={defaultValue === c} className="peer sr-only" />
              <span
                className={`block size-8 rounded-full ${SCHEDULE_COLORS[c].dot} ring-offset-2 ring-offset-surface peer-checked:ring-2 peer-checked:ring-zinc-900 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-4 peer-focus-visible:outline-accent dark:peer-checked:ring-zinc-100`}
              />
              <span className="sr-only">{label}</span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
