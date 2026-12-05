"use client";

import { useState } from "react";
import { ActionForm } from "@/components/ui/action-form";
import type { ActionState } from "@/lib/actions/result";

export type PickPerson = { email: string; name: string; detail: string };

// 공고 설정 화면의 "구성원에서 고르기" 창
export function ViewerPicker({
  recruitmentId,
  people,
  action,
}: {
  recruitmentId: string;
  people: PickPerson[];
  action: (prev: ActionState, data: FormData) => Promise<ActionState>;
}) {
  const [count, setCount] = useState(0);
  return (
    <ActionForm
      action={action}
      submitLabel={count ? `${count}명 지정` : "지정"}
    >
      <input type="hidden" name="recruitmentId" value={recruitmentId} />
      <PeoplePicker name="email" people={people} onChange={setCount} />
    </ActionForm>
  );
}

// 지금 학생회 구성원 중에서 눌러 고른다(폼 안에 넣어 쓴다). 검색은 이름·부서·이메일. 검색으로 가려져도 고른 것은 그대로 남는다
export function PeoplePicker({
  name,
  people,
  onChange,
}: {
  name: string;
  people: PickPerson[];
  onChange?: (count: number) => void;
}) {
  const [q, setQ] = useState("");
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const match = (p: PickPerson) =>
    `${p.name} ${p.detail} ${p.email}`
      .toLocaleLowerCase()
      .includes(q.trim().toLocaleLowerCase());
  const shown = people.filter(match).length;

  return (
    <div className="space-y-2">
      <label htmlFor={`${name}-search`} className="sr-only">
        구성원 검색
      </label>
      <input
        id={`${name}-search`}
        type="search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && e.preventDefault()}
        placeholder="이름·부서·이메일 검색"
        className="h-11 w-full rounded-xl border border-transparent bg-zinc-100 px-3 text-sm focus:outline-2 focus:outline-accent dark:bg-zinc-800"
      />
      {people.length === 0 ? (
        <p className="text-sm text-muted">
          고를 수 있는 구성원이 없습니다. 회장단과 이미 지정한 사람은 빠집니다.
        </p>
      ) : (
        <fieldset className="max-h-72 overflow-y-auto rounded-xl border border-zinc-200 dark:border-zinc-800">
          <legend className="sr-only">열람자로 지정할 구성원</legend>
          {people.map((p) => (
            <label
              key={p.email}
              hidden={!match(p)}
              className="flex min-h-12 cursor-pointer items-center gap-3 border-b border-zinc-200 px-3 py-2 text-sm last:border-b-0 hover:bg-zinc-50 has-checked:bg-accent-soft dark:border-zinc-800 dark:hover:bg-zinc-800"
            >
              <input
                type="checkbox"
                name={name}
                value={p.email}
                checked={picked.has(p.email)}
                onChange={(e) => {
                  const next = new Set(picked);
                  if (e.target.checked) next.add(p.email);
                  else next.delete(p.email);
                  setPicked(next);
                  onChange?.(next.size);
                }}
                className="size-4 accent-accent"
              />
              <span className="min-w-0">
                <span className="font-medium">{p.name}</span>
                <span className="ml-2 text-muted">{p.detail}</span>
              </span>
            </label>
          ))}
          {shown === 0 && (
            <p className="p-3 text-sm text-muted">검색 결과가 없습니다.</p>
          )}
        </fieldset>
      )}
    </div>
  );
}
