"use client";

import { useOptimistic, useTransition, type ReactNode } from "react";
import { changeTaskPriority, changeTaskStatus } from "@/app/(member)/tasks/actions";
import { ManageMenu } from "@/components/ui/manage-menu";
import { toast } from "@/components/ui/toaster";
import { initialActionState } from "@/lib/actions/result";
import type { TaskPriority, TaskStatus } from "@/lib/tasks/labels";

// 상태·우선순위 배지를 누르면 바꿀 수 있는 값이 바로 아래 열린다. 바꿀 수 있는 사람에게만 보여 주며, 실제 검사는 DB 함수가 한다.
// 고르면 저장을 기다리지 않고 배지부터 바꾸고, 실패하면 원래 배지로 돌아가며 이유를 알린다.
// children·badge: 배지 모양(업무는 TaskStatusBadge·TaskPriorityBadge)
export function StatusMenu({
  taskId,
  options,
  field = "status",
  children,
}: {
  taskId: string;
  options: { value: TaskStatus | TaskPriority; label: string; badge: ReactNode }[];
  field?: "status" | "priority";
  children: ReactNode;
}) {
  const [, start] = useTransition();
  const [badge, setBadge] = useOptimistic(children);

  const choose = (option: (typeof options)[number]) => {
    const form = new FormData();
    form.set("task_id", taskId);
    form.set(field, option.value);
    start(async () => {
      setBadge(option.badge);
      const result = await (field === "status" ? changeTaskStatus : changeTaskPriority)(initialActionState, form);
      if (result.status === "error") toast({ message: result.message, tone: "error" });
      // 완료하면 업무 트래커에서는 줄이 사라지므로 무슨 일이 있었는지 알린다
      else if (option.value === "DONE" && result.status === "success") toast({ message: result.message });
    });
  };

  if (options.length === 0) return <>{children}</>;
  return (
    // 목록 줄(링크) 안에 있어도 누르면 이동하지 않고 메뉴만 연다
    <span
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
      }}
    >
      <ManageMenu
        title={field === "status" ? "상태 바꾸기" : "우선순위 바꾸기"}
        trigger={badge}
        items={options.map((option) => ({
          key: option.value,
          label: option.label,
          onSelect: () => choose(option),
        }))}
      />
    </span>
  );
}
