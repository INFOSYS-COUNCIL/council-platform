"use client";

import { useState } from "react";
import { DateTimeRange } from "@/components/ui/date-time-picker";
import { SelectField, TextareaField, TextField, type SelectOption } from "@/components/ui/form-field";
import { PalettePicker } from "@/components/ui/palette-picker";

// 일정 입력칸: 제목·장소, 종일 여부, 시작·종료(종료는 시작보다 앞설 수 없음), 색.
// 종일이면 "YYYY-MM-DD", 아니면 "YYYY-MM-DDTHH:mm"로 보낸다. initial을 주면 수정 폼으로 쓴다.
export type ScheduleInitial = {
  title: string;
  location: string;
  description: string;
  allDay: boolean;
  starts: string;
  ends: string;
  color: string;
};

// 고를 수 있는 분류와 부서. own: 국장은 내 국이 꼭 들어가야 하므로 빼지 못한다(회장단은 null)
export type AudienceChoices = {
  audiences: readonly SelectOption[];
  departments: readonly SelectOption[];
  own: string | null;
};

// audiences: 고를 수 있는 분류. 지금 분류가 목록에 없으면(행사 일정, 다른 국으로 옮긴 국장) 칸을 빼서 분류를 바꾸지 않는다.
export function ScheduleFields({
  defaultDate,
  initial,
  choices: { audiences, departments, own },
  audience: initialAudience,
  departmentIds,
}: {
  defaultDate: string;
  initial?: ScheduleInitial;
  choices: AudienceChoices;
  audience: string | null;
  departmentIds: readonly string[];
}) {
  const [allDay, setAllDay] = useState(initial?.allDay ?? false);
  const [audience, setAudience] = useState(initialAudience);
  const byDepartment = audience === "DEPARTMENT";
  // 처음 값의 종일 여부와 같을 때만 저장된 시작·종료를 쓴다
  const keep = initial && initial.allDay === allDay;
  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField label="제목" name="title" required maxLength={100} defaultValue={initial?.title} />
        <TextField label="장소" name="location" maxLength={100} defaultValue={initial?.location} />
      </div>
      {audiences.some((o) => o.value === audience) && (
        <SelectField label="분류" name="audience" options={audiences} value={audience!} onChange={(e) => setAudience(e.target.value)} hint="고른 분류의 사람과 회장단만 이 일정을 봅니다." />
      )}
      {byDepartment && (
        <fieldset className="space-y-2">
          <legend className="text-sm font-medium">부서 <span className="font-normal text-muted">(여러 개 고를 수 있습니다)</span></legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {departments.map((d) => (
              <label key={d.value} className="flex min-h-12 cursor-pointer items-center gap-2 rounded-lg border border-border-input px-4 text-sm has-checked:border-accent has-checked:bg-accent-soft has-checked:font-medium">
                <input
                  type="checkbox"
                  name="department_ids"
                  value={d.value}
                  defaultChecked={d.value === own || departmentIds.includes(d.value)}
                  disabled={d.value === own}
                />
                {d.label}
                {d.value === own && <input type="hidden" name="department_ids" value={d.value} />}
              </label>
            ))}
          </div>
        </fieldset>
      )}
      <TextareaField label="메모" name="description" rows={3} maxLength={2000} defaultValue={initial?.description} hint="준비물, 할 일 등 일정에 덧붙일 내용 (선택)" />
      <label className="inline-flex items-center gap-2 text-sm font-medium">
        <input type="checkbox" name="all_day" checked={allDay} onChange={(e) => setAllDay(e.target.checked)} />
        하루 종일
      </label>
      <div className="grid gap-4 sm:grid-cols-2">
        {/* key: 종일 여부가 바뀌면 값 형식이 달라지므로 새로 만든다 */}
        <DateTimeRange
          key={`${allDay}-${defaultDate}`}
          startName="starts"
          endName="ends"
          withTime={!allDay}
          required
          defaultStart={keep ? initial.starts : allDay ? defaultDate : `${defaultDate}T10:00`}
          defaultEnd={keep ? initial.ends : allDay ? defaultDate : `${defaultDate}T11:00`}
        />
      </div>
      {byDepartment ? (
        <>
          <input type="hidden" name="color" value={initial?.color ?? "coral"} />
          <p className="text-sm text-muted">부서 일정은 부서 색으로 보입니다. 여러 부서면 첫 부서의 색을 씁니다.</p>
        </>
      ) : (
        <PalettePicker legend="색 (달력에서 일정을 구분하는 색)" defaultValue={initial?.color ?? "coral"} showUsage />
      )}
    </div>
  );
}
