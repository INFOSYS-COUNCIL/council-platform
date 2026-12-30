"use client";

import { useRef, useState } from "react";
import { Dialog } from "@/components/ui/dialog";
import type { SelectOption } from "@/components/ui/form-field";
import { Icon } from "@/components/ui/icon";
import { FOCUS_RING } from "@/components/ui/link-button";
import { NewTaskForm } from "../tasks/new/new-task-form";

// 사람 옆의 + 버튼: 그 사람을 담당자로 골라 둔 업무 만들기 창을 연다
export function AssignButton({
  name,
  userId,
  ...form
}: {
  name: string;
  userId: string;
  departments: SelectOption[];
  members: SelectOption[];
  defaultDepartmentId: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  // 폼은 열 때만 그린다: 사람 수만큼 그리면 무겁고 입력칸 id가 겹친다
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        aria-label={`${name}에게 업무 배분`}
        data-tip="업무 배분"
        onClick={() => {
          setOpen(true);
          ref.current?.showModal();
        }}
        className={`absolute top-0 right-1 grid size-12 place-items-center rounded-lg text-accent hover:bg-zinc-100 dark:hover:bg-zinc-800 ${FOCUS_RING}`}
      >
        <Icon name="plus" />
      </button>
      <Dialog
        ref={ref}
        kind="wide"
        title={`${name}에게 업무 배분`}
        onClose={() => setOpen(false)}
      >
        {open && <NewTaskForm {...form} assigneeId={userId} />}
      </Dialog>
    </>
  );
}
