import { ActionForm } from "@/components/ui/action-form";
import { ManageMenu } from "@/components/ui/manage-menu";
import { DialogButton } from "@/components/ui/dialog-button";
import { isoToSeoulLocal } from "@/lib/dates";
import { scheduleColor } from "@/lib/schedules/colors";
import { timeLabel, type ScheduleTime } from "@/lib/schedules/week";
import { createSchedule, deleteSchedule, updateSchedule } from "./actions";
import { ScheduleFields, type AudienceChoices, type ScheduleInitial } from "./schedule-fields";

// /schedule의 일정 목록·입력 폼

export type ScheduleRow = ScheduleTime & {
  id: string;
  title: string;
  location: string;
  description?: string;
  event_id: string | null;
  created_by: string;
  color: string; // 보이는 색: 부서 일정이면 첫 부서의 색
  own_color: string; // 저장된 색
  event?: { name: string } | null;
  audience: string;
  department_ids: string[];
  departments: { name: string; color: string }[];
};

const audienceLabel = (s: ScheduleRow) =>
  s.audience === "EXECUTIVE"
    ? "회장단"
    : s.audience === "DIRECTOR"
      ? "국장단"
      : (s.departments.map((d) => d.name).join(", ") || "학생회 전체");

function initialOf(s: ScheduleRow): ScheduleInitial {
  return {
    title: s.title,
    location: s.location,
    description: s.description ?? "",
    allDay: s.is_all_day,
    starts: s.is_all_day ? (s.start_date ?? "") : isoToSeoulLocal(s.starts_at),
    ends: s.is_all_day ? (s.end_date ?? "") : isoToSeoulLocal(s.ends_at),
    color: s.own_color,
  };
}

// canManage: 만든 사람·회장단·행사 관리자(DB 함수와 같은 기준)
export function ScheduleItem({
  s,
  canManage,
  choices,
  prefix,
}: {
  s: ScheduleRow;
  canManage: boolean;
  choices: AudienceChoices;
  prefix?: string;
}) {
  return (
    <li className="flex flex-wrap items-center justify-end gap-2 rounded-lg border border-zinc-200 bg-surface p-4 dark:border-zinc-800">
      <span className="flex min-w-40 flex-1 items-start gap-2">
        {/* 여러 부서의 일정이면 부서 색을 모두 보인다 */}
        <span aria-hidden="true" className="mt-2 flex shrink-0 -space-x-1">
          {(s.departments.length > 0 ? s.departments : [s]).map((d, i) => (
            <span
              key={i}
              className={`size-2.5 rounded-full ring-1 ring-surface ${scheduleColor(d.color).dot}`}
            />
          ))}
        </span>
        <span className="min-w-0">
          <span className="mr-2 text-sm font-semibold text-coral-800 dark:text-coral-300">
            {timeLabel(s)}
          </span>
          <span className="font-medium">
            {prefix && `${prefix} `}
            {s.title}
          </span>
          <span className="block text-sm text-zinc-600 dark:text-zinc-400">
            {[s.event?.name ?? audienceLabel(s), s.location]
              .filter(Boolean)
              .join(" · ")}
          </span>
        </span>
      </span>
      <DialogButton label="상세" title={s.title} kind="drawer">
        <dl className="grid grid-cols-[64px_1fr] gap-2 text-sm">
          {!s.event && (
            <>
              <dt className="text-muted">분류</dt>
              <dd>{audienceLabel(s)}</dd>
            </>
          )}
          <dt className="text-muted">시간</dt>
          <dd>{timeLabel(s)}</dd>
          <dt className="text-muted">시작</dt>
          <dd>{initialOf(s).starts.replace("T", " ")}</dd>
          <dt className="text-muted">종료</dt>
          <dd>{initialOf(s).ends.replace("T", " ")}</dd>
          <dt className="text-muted">장소</dt>
          <dd>{s.location || "미정"}</dd>
          {s.event && (
            <>
              <dt className="text-muted">행사</dt>
              <dd>{s.event.name}</dd>
            </>
          )}
        </dl>
        <p className="whitespace-pre-wrap text-sm leading-relaxed">
          {s.description || "등록한 설명이 없습니다."}
        </p>
      </DialogButton>
      {canManage && (
        <ManageMenu
          title="일정 관리"
          subtitle={s.title}
          items={[
            {
              key: "edit",
              label: "수정",
              content: (
                <ActionForm
                  action={updateSchedule}
                  submitLabel="변경 사항 저장"
                  closeOnSuccess
                >
                  <input type="hidden" name="schedule_id" value={s.id} />
                  <ScheduleFields
                    defaultDate={initialOf(s).starts.slice(0, 10)}
                    initial={initialOf(s)}
                    choices={choices}
                    // 행사 일정이나 내 국이 빠진 부서 일정(국을 옮긴 국장)은 분류 칸을 빼서 그대로 둔다
                    audience={
                      s.event_id ||
                      (s.audience === "DEPARTMENT" &&
                        choices.own &&
                        !s.department_ids.includes(choices.own))
                        ? null
                        : s.audience
                    }
                    departmentIds={s.department_ids}
                  />
                </ActionForm>
              ),
            },
            {
              key: "delete",
              label: "삭제",
              danger: true,
              content: (
                <ActionForm action={deleteSchedule} undo submitLabel="삭제">
                  <p className="text-sm">
                    이 일정을 삭제합니다. 삭제 직후 뜨는 안내에서만 되돌릴 수 있습니다.
                  </p>
                  <input type="hidden" name="schedule_id" value={s.id} />
                </ActionForm>
              ),
            },
          ]}
        />
      )}
    </li>
  );
}

export function NewScheduleForm({
  defaultDate,
  choices,
  audience,
  departmentIds,
}: {
  defaultDate: string;
  choices: AudienceChoices;
  audience: string;
  departmentIds: string[];
}) {
  return (
    <ActionForm action={createSchedule} submitLabel="일정 추가" closeOnSuccess>
      <ScheduleFields
        defaultDate={defaultDate}
        choices={choices}
        audience={audience}
        departmentIds={departmentIds}
      />
    </ActionForm>
  );
}
