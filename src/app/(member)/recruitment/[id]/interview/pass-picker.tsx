"use client";

import { useId } from "react";

export type DeptOption = { id: string; name: string };

// 합격을 누르면 뜨는 부서 고르기. 처음 값은 1지망이다
export function PassPicker({
  departments,
  defaultId,
  disabled = false,
  onConfirm,
  onCancel,
}: {
  departments: DeptOption[];
  defaultId: string;
  disabled?: boolean;
  onConfirm: (departmentId: string) => void;
  onCancel: () => void;
}) {
  const id = useId();
  return (
    <form
      className="w-full space-y-2"
      onSubmit={(e) => {
        e.preventDefault();
        onConfirm(new FormData(e.currentTarget).get("dept") as string);
      }}
    >
      <label htmlFor={id} className="block text-xs font-semibold">
        합격 부서
      </label>
      <select
        id={id}
        name="dept"
        defaultValue={defaultId}
        required
        autoFocus
        className="min-h-10 w-full rounded-md border border-zinc-300 bg-white px-2 text-sm dark:border-zinc-700 dark:bg-zinc-950"
      >
        {departments.map((d) => (
          <option key={d.id} value={d.id}>
            {d.name}
          </option>
        ))}
      </select>
      <div className="grid grid-cols-2 gap-2">
        <button
          type="submit"
          disabled={disabled}
          className="text-action text-action-primary min-h-10 text-sm font-semibold disabled:opacity-50"
        >
          합격 확정
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="text-action text-action-secondary min-h-10 text-sm font-semibold"
        >
          취소
        </button>
      </div>
    </form>
  );
}
