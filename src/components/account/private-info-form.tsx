"use client";

import Link from "next/link";
import {
  startTransition,
  useActionState,
  useRef,
  useState,
} from "react";
import { savePrivateInfo } from "@/app/welcome/actions";
import { TextField } from "@/components/ui/form-field";
import { FormMessage } from "@/components/ui/form-message";
import { FOCUS_RING } from "@/components/ui/link-button";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { Dialog } from "@/components/ui/dialog";
import { privateInfoErrors } from "@/lib/auth/private-info-rules";
import { initialActionState, type FieldErrors } from "@/lib/actions/result";

// 이름·학번·전화번호 입력과 개인정보 수집 동의. 처음 로그인(welcome)과 내 계정 수정에 함께 쓴다.
export function PrivateInfoForm({
  welcome,
  next,
  initial,
}: {
  welcome: boolean;
  // 저장 뒤 돌아갈 곳(첫 정보 입력에서만)
  next?: string;
  initial: {
    name: string;
    studentNo: string;
    phone: string;
    consented: boolean;
  };
}) {
  const [state, action, pending] = useActionState(
    savePrivateInfo,
    initialActionState,
  );
  // 이름·학번을 처음 저장할 때는 한 번 더 보여 주고 확인받는다(저장하면 본인이 못 바꾼다)
  const [confirm, setConfirm] = useState<FormData | null>(null);
  // 다음 칸으로 넘어갈 때(와 저장을 누를 때)만 검사해, 틀린 이유를 그 칸 바로 밑에 적는다
  // 누르는 도중에 오류 글이 생기거나 사라지면 화면이 밀려 클릭이 빗나가므로, 손을 뗀 뒤에 보여 준다
  const released = useRef<Promise<unknown>>(Promise.resolve());
  const [found, setFound] = useState<FieldErrors>({});
  const errors = state.status === "error" ? { ...state.fieldErrors, ...found } : found;
  // 이름·학번은 한 번 저장하면 본인이 바꿀 수 없다(회장단만 고친다. DB 함수가 막는다). 전화번호는 본인이 고친다
  const locked = !!initial.studentNo;
  const lockHint =
    "처음 입력한 뒤에는 바꿀 수 없습니다. 바꿔야 하면 회장단에 요청해 주세요.";
  const lockedClass = locked
    ? "cursor-not-allowed bg-zinc-100 text-muted dark:bg-zinc-800"
    : "";
  // 동의는 처음 입력할 때 받는다. 이미 동의했으면 내 계정에서는 다시 보이지 않는다
  const askConsent = welcome || !initial.consented;
  return (
    // <form action>은 제출 뒤 입력을 비우므로 직접 제출한다(실패해도 입력이 남게)
    <form
      className="space-y-6"
      noValidate
      onPointerDown={() => {
        released.current = new Promise((done) => {
          window.addEventListener("pointerup", done, { once: true });
          window.addEventListener("pointercancel", done, { once: true });
        });
      }}
      onBlur={(e) => {
        const form = e.currentTarget;
        const { name } = e.target as unknown as HTMLInputElement;
        if (!name) return;
        void released.current.then(() =>
          setTimeout(() => {
            const wrong = privateInfoErrors(new FormData(form));
            setFound((now) => ({ ...now, [name]: wrong[name] }));
          }),
        );
      }}
      onSubmit={(e) => {
        e.preventDefault();
        const form = e.currentTarget;
        const data = new FormData(form);
        const wrong = privateInfoErrors(data);
        setFound(wrong);
        const first = Object.keys(wrong)[0];
        if (first)
          return form.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
        if (locked) startTransition(() => action(data));
        else setConfirm(data);
      }}
    >
      {welcome && <input type="hidden" name="welcome" value="1" />}
      {welcome && next && <input type="hidden" name="next" value={next} />}
      {/* 잠긴 칸은 눌러지지 않게 disabled로 두고(disabled 칸은 제출되지 않는다) 값은 숨은 칸으로 보낸다 */}
      {locked && (
        <>
          <input type="hidden" name="full_name" value={initial.name} />
          <input type="hidden" name="student_no" value={initial.studentNo} />
        </>
      )}
      {!locked && (
        <Alert tone="warning">
          <strong>이름과 학번은 저장한 뒤에는 수정할 수 없습니다.</strong>{" "}
          정확히 입력해 주세요. 전화번호는 나중에 내 계정에서 바꿀 수 있습니다.
        </Alert>
      )}
      <TextField
        label="이름"
        name="full_name"
        required
        maxLength={30}
        autoComplete="name"
        hint={locked ? lockHint : undefined}
        disabled={locked}
        className={lockedClass}
        defaultValue={initial.name}
        error={errors.full_name}
      />
      <TextField
        label="학번"
        name="student_no"
        required
        inputMode="numeric"
        maxLength={10}
        autoComplete="off"
        hint={locked ? lockHint : "숫자 10자리"}
        disabled={locked}
        className={lockedClass}
        defaultValue={initial.studentNo}
        error={errors.student_no}
      />
      <TextField
        label="전화번호"
        name="phone"
        type="tel"
        required
        inputMode="tel"
        autoComplete="tel-national"
        placeholder="010-0000-0000"
        defaultValue={initial.phone}
        error={errors.phone}
      />
      {!askConsent && <input type="hidden" name="consent" value="on" />}
      {askConsent && (
        <div className="space-y-2 rounded-xl border border-zinc-200 p-4 text-sm dark:border-zinc-800">
          <label className="flex items-start gap-2 font-medium">
            <input
              type="checkbox"
              name="consent"
              required
              defaultChecked={initial.consented}
              className="mt-0 size-4 accent-accent"
              aria-invalid={errors.consent ? true : undefined}
              aria-describedby={errors.consent ? "consent-error" : "consent-detail"}
            />
            개인정보 수집·이용에 동의합니다 (필수)
          </label>
          {errors.consent && (
            <p id="consent-error" className="pl-6 text-danger">{errors.consent}</p>
          )}
          <p id="consent-detail" className="pl-6 text-muted">
            이름·학번·전화번호를 학생회 연락(건의 처리, 행사 안내)에 씁니다.
            학번·전화번호는 본인과 회장단만 봅니다.{" "}
            <Link
              href="/privacy"
              target="_blank"
              className={`underline ${FOCUS_RING}`}
            >
              개인정보처리방침
            </Link>
          </p>
        </div>
      )}
      <FormMessage state={state} />
      <Button
        type="submit"
        disabled={pending}
        aria-busy={pending}
        className="w-full"
      >
        {pending
          ? "저장 중…"
          : welcome
            ? "정보 저장하고 시작하기"
            : "내 정보 저장하기"}
      </Button>
      {confirm && (
        <Dialog
          kind="confirm"
          autoOpen
          title="이 정보로 저장할까요?"
          onClose={() => setConfirm(null)}
        >
          <p className="text-sm">저장하면 이름·학번은 바꿀 수 없습니다.</p>
          <dl className="grid grid-cols-[4rem_1fr] gap-y-2 text-sm">
            <dt className="text-muted">이름</dt>
            <dd>{String(confirm.get("full_name") ?? "")}</dd>
            <dt className="text-muted">학번</dt>
            <dd>{String(confirm.get("student_no") ?? "")}</dd>
          </dl>
          <div className="flex flex-wrap gap-2">
            <Button
              autoFocus
              onClick={(e) => {
                e.currentTarget.closest("dialog")?.close();
                startTransition(() => action(confirm));
              }}
            >
              확인하고 저장
            </Button>
            <Button
              variant="secondary"
              onClick={(e) => e.currentTarget.closest("dialog")?.close()}
            >
              다시 고치기
            </Button>
          </div>
        </Dialog>
      )}
    </form>
  );
}
