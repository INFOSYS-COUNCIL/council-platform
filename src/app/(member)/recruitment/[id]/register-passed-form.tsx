"use client";

import { useEffect, useRef, useState } from "react";
import { ActionForm } from "@/components/ui/action-form";
import { Badge } from "@/components/ui/badge";
import { registerPassed } from "../actions";

export type PassedPerson = {
  id: string;
  name: string;
  studentNo: string;
  email: string;
  registered: boolean;
};

const CHECK = "size-4 shrink-0 accent-accent";

// 합격자를 국별로 보여 주고, 체크한 사람만 학생회 등록 명단에 넣는다. 이미 등록된 사람은 고를 수 없다
export function RegisterPassedForm({
  recruitmentId,
  termName,
  groups,
}: {
  recruitmentId: string;
  termName: string;
  groups: { name: string; people: PassedPerson[] }[];
}) {
  const open = groups.flatMap((g) => g.people.filter((p) => !p.registered));
  // 처음엔 아무도 고르지 않는다: 체크하는 것이 확인 절차다
  const [picked, setPicked] = useState<Set<string>>(() => new Set());

  const allRef = useRef<HTMLInputElement>(null);
  const count = open.filter((p) => picked.has(p.id)).length;
  const all = open.length > 0 && count === open.length;
  useEffect(() => {
    if (allRef.current) allRef.current.indeterminate = count > 0 && !all;
  }, [count, all]);

  const toggle = (ids: string[], on: boolean) =>
    setPicked((prev) => {
      const next = new Set(prev);
      for (const id of ids) {
        if (on) next.add(id);
        else next.delete(id);
      }
      return next;
    });

  const total = groups.reduce((n, g) => n + g.people.length, 0);
  if (total === 0)
    return <p className="text-sm text-muted">합격자가 없습니다.</p>;

  return (
    <ActionForm
      action={registerPassed}
      submitLabel={`선택한 ${count}명 등록`}
      confirmMessage={`${count}명을 ${termName} 학생회 국원으로 등록할까요? 다음에 로그인하면 바로 학생회 구성원이 됩니다.`}
      className="space-y-4"
    >
      <input type="hidden" name="id" value={recruitmentId} />
      <p className="text-sm text-muted">
        체크한 합격자를 지원한 학교 계정 그대로 {termName} 학생회 국원으로
        넣습니다. 합격한 국의 부서로 들어가며(없으면 새로 만듦), 이미 등록된
        사람은 고를 수 없습니다.
      </p>

      <label className="flex min-h-11 items-center gap-3 rounded-xl border border-zinc-200 px-4 text-sm font-semibold dark:border-zinc-800">
        <input
          ref={allRef}
          type="checkbox"
          className={CHECK}
          checked={all}
          disabled={open.length === 0}
          onChange={(e) =>
            toggle(
              open.map((p) => p.id),
              e.target.checked,
            )
          }
        />
        모두 선택
        <span className="ml-auto font-normal text-muted tabular-nums">
          {count} / {open.length}명 선택
          {total > open.length && ` · ${total - open.length}명 등록됨`}
        </span>
      </label>

      <div className="space-y-3">
        {groups
          .filter((g) => g.people.length > 0)
          .map((g) => {
            const ids = g.people.filter((p) => !p.registered).map((p) => p.id);
            const groupAll =
              ids.length > 0 && ids.every((id) => picked.has(id));
            return (
              <section
                key={g.name}
                aria-label={`${g.name} 합격자`}
                className="overflow-hidden rounded-xl border border-zinc-200 dark:border-zinc-800"
              >
                <label className="flex min-h-11 items-center gap-3 bg-zinc-50 px-4 text-sm font-semibold dark:bg-zinc-900">
                  <input
                    type="checkbox"
                    className={CHECK}
                    checked={groupAll}
                    disabled={ids.length === 0}
                    onChange={(e) => toggle(ids, e.target.checked)}
                    aria-label={`${g.name} 모두 선택`}
                  />
                  {g.name}
                  <span className="font-normal text-muted">
                    {g.people.length}명
                  </span>
                </label>
                <ul className="divide-y divide-zinc-200 dark:divide-zinc-800">
                  {g.people.map((p) => (
                    <li key={p.id}>
                      <label
                        className={`flex min-h-12 items-center gap-3 px-4 py-2 text-sm ${p.registered ? "opacity-60" : "cursor-pointer hover:bg-zinc-50 dark:hover:bg-zinc-900"}`}
                      >
                        <input
                          type="checkbox"
                          name="app"
                          value={p.id}
                          className={CHECK}
                          checked={!p.registered && picked.has(p.id)}
                          disabled={p.registered}
                          onChange={(e) => toggle([p.id], e.target.checked)}
                        />
                        <span className="shrink-0">
                          <span className="font-medium">{p.name}</span>
                          <span className="ml-2 text-xs text-muted tabular-nums">
                            {p.studentNo}
                          </span>
                        </span>
                        <span
                          className="min-w-0 flex-1 truncate text-muted"
                          title={p.email}
                        >
                          {p.email}
                        </span>
                        {p.registered && <Badge tone="neutral">등록됨</Badge>}
                      </label>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
      </div>
    </ActionForm>
  );
}
