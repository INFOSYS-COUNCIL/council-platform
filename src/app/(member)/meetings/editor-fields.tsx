"use client";

import type { MemberOption } from "@/lib/org/options";

// 회의록 만들기·편집자 추가가 함께 쓰는 편집자 고르기. 이름: editor_ids
// 국마다 묶어 보여 주고 "전체"로 그 국을 한 번에 고르거나 푼다.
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
    <div className="max-h-80 space-y-4 overflow-y-auto rounded-md border border-zinc-200 p-4 dark:border-zinc-800">
      {[...new Set(members.map(groupOf))].map((group) => (
        <div key={group} role="group" aria-label={group}>
          <div className="flex items-center justify-between gap-2 text-sm font-medium">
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
              className="text-action min-h-12 px-4 text-sm font-medium text-muted pointer-coarse:min-h-12 focus-visible:outline-2 focus-visible:outline-accent"
            >
              전체
            </button>
          </div>
          <div className="grid gap-x-2 sm:grid-cols-2">
            {members
              .filter((m) => groupOf(m) === group)
              .map((m) => (
                <label
                  key={m.userId}
                  className="flex min-h-12 items-center gap-2 text-sm pointer-coarse:min-h-12"
                >
                  <input
                    type="checkbox"
                    name="editor_ids"
                    value={m.userId}
                    defaultChecked={defaultIds.includes(m.userId)}
                    className="accent-coral-700"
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
