"use client";

import { useActionState, useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Icon } from "@/components/ui/icon";
import { FOCUS_RING } from "@/components/ui/link-button";
import {
  SelectField,
  TextField,
  type SelectOption,
} from "@/components/ui/form-field";
import { FormMessage, withToast } from "@/components/ui/form-message";
import { keepInput } from "@/components/ui/keep-input";
import { SubmitButton } from "@/components/ui/submit-button";
import { initialActionState, type ActionState } from "@/lib/actions/result";
import { ROLE_LABELS, ROLE_ORDER, type MemberRole } from "@/lib/auth/roles";
import {
  cancelAccount,
  correctStudentNo,
  deleteAccount,
  reactivateMember,
  updateAccount,
} from "./actions";

// 표의 "관리" 칸: ⋯ 버튼을 누르면 설정 창(dialog)이 열리고, 할 일을 골라 처리한다.
// 표가 가로로 스크롤되므로 떠 있는 메뉴 대신 화면 가운데 창을 쓴다(잘리지 않고, Esc로 닫힌다).

const roleOptions = ROLE_ORDER.map((role) => ({
  value: role,
  label: ROLE_LABELS[role],
}));
const MENU_ITEM =
  "flex min-h-12 w-full items-center rounded-lg px-4 py-2 text-left text-sm";

type Mode =
  | "menu"
  | "update"
  | "studentNo"
  | "cancel"
  | "delete"
  | "reactivate";

function fieldError(state: ActionState, field: string) {
  return state.status === "error" ? state.fieldErrors?.[field] : undefined;
}

type Account = {
  id: string;
  email: string;
  role: MemberRole;
  department_id: string | null;
  position_id: string | null;
  student_no: string | null;
  is_active: boolean;
};

export function AccountActions({
  account,
  activated,
  ended = false,
  director,
  departments,
  positions,
}: {
  account: Account;
  activated: boolean;
  ended?: boolean;
  director: boolean;
  departments: SelectOption[];
  positions: SelectOption[];
}) {
  const id = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [mode, changeMode] = useState<Mode>("menu");
  const [moved, setMoved] = useState(false);
  const setMode = (next: Mode) => {
    changeMode(next);
    setMoved(true);
  };
  const [updated, update] = useActionState(
    withToast(updateAccount),
    initialActionState,
  );
  const [cancelled, cancel] = useActionState(
    withToast(cancelAccount),
    initialActionState,
  );
  const [deleted, remove] = useActionState(
    withToast(deleteAccount),
    initialActionState,
  );
  const [corrected, correct] = useActionState(
    withToast(correctStudentNo),
    initialActionState,
  );
  const [reactivated, reactivate] = useActionState(
    withToast(reactivateMember),
    initialActionState,
  );
  const [studentNo, setStudentNo] = useState(account.student_no ?? "");
  const [role, setRole] = useState<string>(account.role);
  const [departmentId, setDepartmentId] = useState(account.department_id ?? "");
  const [positionId, setPositionId] = useState(account.position_id ?? "");

  const pending = account.is_active && !activated;
  const items: { mode: Mode; label: string; danger?: boolean }[] = [
    ...(ended && account.is_active
      ? [{ mode: "reactivate" as const, label: "학생회 권한 다시 주기" }]
      : []),
    ...(pending ? [{ mode: "update" as const, label: "수정" }] : []),
    ...(account.is_active
      ? [{ mode: "studentNo" as const, label: "학번 정정" }]
      : []),
    ...(pending ? [{ mode: "cancel" as const, label: "등록 취소" }] : []),
    ...(!activated
      ? [{ mode: "delete" as const, label: "명단에서 삭제", danger: true }]
      : []),
  ];
  if (items.length === 0) return null;

  const open = () => {
    changeMode("menu");
    setMoved(false);
    dialogRef.current?.showModal();
  };
  const back = (
    <Button
      variant="secondary"
      icon="arrow-left"
      onClick={() => setMode("menu")}
    >
      뒤로
    </Button>
  );

  return (
    <>
      <button
        type="button"
        onClick={open}
        aria-haspopup="dialog"
        aria-label={`${account.email} 설정`}
        data-tip="설정"
        className={`text-action grid size-12 place-items-center text-muted ${FOCUS_RING}`}
      >
        <Icon name="more" />
      </button>

      <Dialog ref={dialogRef} title="승인 명단 설정" subtitle={account.email}>
        {/* 안으로 들어가면 오른쪽에서, 뒤로 오면 왼쪽에서 들어온다 */}
        <div
          key={mode}
          className={
            mode !== "menu" ? "step-next" : moved ? "step-back" : undefined
          }
        >
        {mode === "menu" && (
          <ul className="space-y-2">
            {items.map((item) => (
              <li key={item.mode}>
                <button
                  type="button"
                  onClick={() => setMode(item.mode)}
                  className={`text-action ${`${MENU_ITEM} ${item.danger ? "text-danger" : ""}`}`}
                >
                  {item.label}
                </button>
              </li>
            ))}
          </ul>
        )}

        {mode === "update" && (
          <form action={update} onSubmit={keepInput(update)} className="space-y-6">
            <input type="hidden" name="accountId" value={account.id} />
            {!director && (
              <>
                <SelectField
                  id={`${id}-role`}
                  name="role"
                  label="역할"
                  options={roleOptions}
                  value={role}
                  onChange={(event) => setRole(event.target.value)}
                />
                <SelectField
                  id={`${id}-department`}
                  name="departmentId"
                  label="부서"
                  options={departments}
                  placeholder="부서 없음"
                  value={departmentId}
                  onChange={(event) => setDepartmentId(event.target.value)}
                  error={fieldError(updated, "departmentId")}
                />
              </>
            )}
            <SelectField
              id={`${id}-position`}
              name="positionId"
              label="직책"
              options={positions}
              placeholder="직책 없음"
              value={positionId}
              onChange={(event) => setPositionId(event.target.value)}
            />
            <div className="flex gap-2">
              {back}
              <SubmitButton>수정 저장</SubmitButton>
            </div>
            <FormMessage state={updated} />
          </form>
        )}

        {mode === "studentNo" && (
          <form action={correct} className="space-y-6">
            <input type="hidden" name="accountId" value={account.id} />
            <TextField
              id={`${id}-student`}
              name="studentNo"
              label="새 학번"
              inputMode="numeric"
              autoComplete="off"
              hint="숫자 10자리"
              value={studentNo}
              onChange={(event) => setStudentNo(event.target.value)}
              error={fieldError(corrected, "studentNo")}
            />
            <div className="flex gap-2">
              {back}
              <SubmitButton>학번 저장</SubmitButton>
            </div>
            <FormMessage state={corrected} />
          </form>
        )}

        {mode === "cancel" && (
          <form action={cancel} className="space-y-2">
            <p className="text-sm">
              승인 등록을 취소할까요? 기록은 “등록 취소”로 남고, 이 사람이
              로그인해도 구성원이 되지 않습니다.
            </p>
            <input type="hidden" name="accountId" value={account.id} />
            <input type="hidden" name="confirm" value="yes" />
            <div className="flex gap-2">
              {back}
              <SubmitButton variant="secondary">등록 취소</SubmitButton>
            </div>
            <FormMessage state={cancelled} />
          </form>
        )}

        {mode === "reactivate" && (
          <form action={reactivate} className="space-y-2">
            <p className="text-sm">
              소속을 종료한 이 사람에게 학생회 권한을 다시 줍니다.
              역할·부서·직책은 이 명단에 적힌 대로 돌아가고, 바꾸려면 다시 준 뒤
              &quot;학생회 명단&quot;에서 고쳐 주세요.
            </p>
            <input type="hidden" name="accountId" value={account.id} />
            <div className="flex gap-2">
              {back}
              <SubmitButton>권한 다시 주기</SubmitButton>
            </div>
            <FormMessage state={reactivated} />
          </form>
        )}

        {mode === "delete" && (
          <form action={remove} className="space-y-2">
            <p className="text-sm">
              명단에서 완전히 삭제할까요? 되돌릴 수 없습니다. 삭제한 뒤 같은
              이메일을 다시 등록할 수 있습니다.
            </p>
            <input type="hidden" name="accountId" value={account.id} />
            <input type="hidden" name="confirm" value="yes" />
            <div className="flex gap-2">
              {back}
              <SubmitButton>삭제</SubmitButton>
            </div>
            <FormMessage state={deleted} />
          </form>
        )}
        </div>
      </Dialog>
    </>
  );
}
