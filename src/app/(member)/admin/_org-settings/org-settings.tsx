"use client";

import { useActionState, useEffect, useRef } from "react";
import type { ActionState } from "@/lib/actions/result";
import { initialActionState } from "@/lib/actions/result";
import { DialogButton } from "@/components/ui/dialog-button";
import { EmptyState } from "@/components/ui/empty-state";
import { FormMessage } from "@/components/ui/form-message";
import { ManageMenu } from "@/components/ui/manage-menu";
import { TextField } from "@/components/ui/form-field";
import { PalettePicker } from "@/components/ui/palette-picker";
import { scheduleColor } from "@/lib/schedules/colors";
import { SortableList } from "@/components/ui/sortable-list";
import { keepInput } from "@/components/ui/keep-input";
import { SubmitButton } from "@/components/ui/submit-button";

export type OrgItem = {
  id: string;
  name: string;
  sort_order: number;
  is_active: boolean;
  color?: string; // 부서만: 일정에 보이는 색
};
type Action = (previous: ActionState, data: FormData) => Promise<ActionState>;

export function OrgSettings({
  label,
  items,
  create,
  emptyHint,
  reorder,
  update,
  setActive,
  remove,
}: {
  label: string;
  items: OrgItem[];
  create?: Action;
  emptyHint?: string;
  reorder: (ids: string[]) => Promise<ActionState>;
  update: Action;
  setActive: Action;
  remove: Action;
}) {
  const sorted = [...items].sort(
    (a, b) => a.sort_order - b.sort_order || a.name.localeCompare(b.name),
  );
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm text-muted">≡ 손잡이를 끌어 순서를 바꿉니다.</p>
        {create && <CreateButton label={label} create={create} />}
      </div>
      {sorted.length === 0 ? (
        <EmptyState
          title={`등록된 ${label} 항목이 없습니다`}
          description={emptyHint ?? `${label} 추가 버튼으로 만들어 주세요.`}
        />
      ) : (
        <SortableList
          items={sorted.map((item) => ({
            id: item.id,
            label: item.name,
            node: (
              <OrgRow
                label={label}
                item={item}
                update={update}
                setActive={setActive}
                remove={remove}
              />
            ),
          }))}
          onReorder={reorder}
          className="workspace-list"
          itemClassName="items-center px-2 py-2"
        />
      )}
    </div>
  );
}

function CreateButton({ label, create }: { label: string; create: Action }) {
  const [createState, createAction] = useActionState(
    create,
    initialActionState,
  );
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (createState.status === "success") formRef.current?.reset();
  }, [createState]);
  return (
    <DialogButton
      label={`${label} 추가`}
      title={`새 ${label} 추가`}
      icon="plus"
    >
      <form
        ref={formRef}
        action={createAction}
        onSubmit={keepInput(createAction)}
        className="space-y-2"
      >
        <TextField
          label="이름"
          name="name"
          required
          maxLength={100}
          error={
            createState.status === "error"
              ? createState.fieldErrors?.name
              : undefined
          }
        />
        <SubmitButton>추가</SubmitButton>
        <FormMessage state={createState} />
      </form>
    </DialogButton>
  );
}

function OrgRow({
  label,
  item,
  update,
  setActive,
  remove,
}: {
  label: string;
  item: OrgItem;
  update: Action;
  setActive: Action;
  remove: Action;
}) {
  const [updateState, updateAction] = useActionState(
    update,
    initialActionState,
  );
  const [activeState, activeAction] = useActionState(
    setActive,
    initialActionState,
  );
  const [removeState, removeAction] = useActionState(
    remove,
    initialActionState,
  );
  return (
    <div
      className={`flex items-center justify-between gap-2 pr-2 ${item.is_active ? "" : "opacity-65"}`}
    >
      <p className="min-w-0 font-medium">
        {item.color && (
          <span
            aria-hidden="true"
            className={`mr-2 inline-block size-3 rounded-full ${scheduleColor(item.color).dot}`}
          />
        )}
        {item.name}
        {!item.is_active && (
          <span className="ml-2 text-sm font-normal text-zinc-600 dark:text-zinc-400">
            · 사용 중지
          </span>
        )}
      </p>
      <ManageMenu
        title={`${label} 관리`}
        subtitle={item.name}
        items={[
          {
            key: "edit",
            label: "수정",
            content: (
              <form
                action={updateAction}
                onSubmit={keepInput(updateAction)}
                className="space-y-2"
              >
                <input type="hidden" name="id" value={item.id} />
                <TextField
                  id={`name-${item.id}`}
                  label={`${label} 이름`}
                  name="name"
                  defaultValue={item.name}
                  required
                  maxLength={100}
                  error={
                    updateState.status === "error"
                      ? updateState.fieldErrors?.name
                      : undefined
                  }
                />
                {item.color && (
                  <PalettePicker legend="색 (일정에 보이는 부서 색)" defaultValue={item.color} />
                )}
                <SubmitButton>수정 저장</SubmitButton>
                <FormMessage state={updateState} />
              </form>
            ),
          },
          {
            key: "active",
            label: item.is_active ? "사용 중지" : "다시 사용",
            content: (
              <form action={activeAction} className="space-y-2">
                <p className="text-sm">
                  {item.is_active
                    ? `이 ${label}을(를) 더 이상 고를 수 없게 합니다. 지금 소속된 사람이 있으면 중지되지 않습니다. 기록은 남습니다.`
                    : `이 ${label}을(를) 다시 고를 수 있게 합니다.`}
                </p>
                <input type="hidden" name="id" value={item.id} />
                <input
                  type="hidden"
                  name="active"
                  value={item.is_active ? "false" : "true"}
                />
                <SubmitButton>
                  {item.is_active ? "사용 중지" : "다시 사용"}
                </SubmitButton>
                <FormMessage state={activeState} />
              </form>
            ),
          },
          {
            key: "delete",
            label: "삭제",
            danger: true,
            content: (
              <form action={removeAction} className="space-y-2">
                <p className="text-sm">{`이 ${label}을(를) 완전히 삭제합니다. 되돌릴 수 없습니다. 이 ${label}을(를) 쓰는 구성원이나 기록이 있으면 지워지지 않으니, 그때는 사용 중지해 주세요.`}</p>
                <input type="hidden" name="id" value={item.id} />
                <SubmitButton>삭제</SubmitButton>
                <FormMessage state={removeState} />
              </form>
            ),
          },
        ]}
      />
    </div>
  );
}
