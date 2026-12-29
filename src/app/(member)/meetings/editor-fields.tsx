"use client";

import type { MemberOption } from "@/lib/org/options";

// 회의록 만들기·편집자 추가가 함께 쓰는 편집자 고르기. 이름: editor_ids
// 국마다 묶어 보여 주고 "전체 선택·해제"로 그 국을 한 번에 고르거나 푼다.
export function MeetingEditorFields({
  members,
  defaultIds = [],
}: {
  members: MemberOption[];
  defaultIds?: string[];
}) {
  const groupOf = (m: MemberOption) => m.departmentName ?? "소속 국 없음";
  if (members.length === 0)
    return (
      <p className="text-sm text-zinc-600 dark:text-zinc-400">
        지정할 수 있는 구성원이 없습니다.
      </p>
    );
  return (
    <div className="max-h-80 divide-y divide-zinc-200 overflow-y-auto rounded-xl border border-border-input bg-surface dark:divide-zinc-800">
      {[...new Set(members.map(groupOf))].map((group) => (
        <div key={group} role="group" aria-label={group} className="group p-2">
          <div className="flex items-center justify-between gap-2 pl-2 text-sm font-semibold">
            {group}
            <button
              type="button"
              aria-label={`${group} 전체 고르기·풀기`}
              onClick={(e) => {
                const boxes = [
                  ...e.currentTarget
                    .closest("[role=group]")!
                    .querySelectorAll<HTMLInputElement>("input"),
                ];
                const checked = boxes.some((b) => !b.checked);
                boxes.forEach((b) => (b.checked = checked));
              }}
              className="min-h-12 rounded-lg px-2 text-sm font-semibold text-accent hover:bg-accent-soft focus-visible:outline-2 focus-visible:outline-accent"
            >
              {/* 하나라도 안 골랐으면 "선택", 모두 골랐으면 "해제" */}
              <span className="hidden group-has-[input:not(:checked)]:inline">전체 선택</span>
              <span className="group-has-[input:not(:checked)]:hidden">전체 해제</span>
            </button>
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            {members
              .filter((m) => groupOf(m) === group)
              .map((m) => (
                <label
                  key={m.userId}
                  className="flex min-h-12 cursor-pointer items-center gap-2 rounded-lg px-2 text-sm hover:bg-zinc-100 has-checked:bg-accent-soft has-checked:font-medium dark:hover:bg-zinc-800"
                >
                  <input
                    type="checkbox"
                    name="editor_ids"
                    value={m.userId}
                    defaultChecked={defaultIds.includes(m.userId)}
                  />
                  {m.name}
                </label>
              ))}
          </div>
        </div>
      ))}
    </div>
  );
}
