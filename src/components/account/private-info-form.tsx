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
  // 전화번호는 선택 항목이라 동의를 따로 받는다(이미 저장한 번호를 고칠 때는 묻지 않는다)
  const askPhoneConsent = askConsent || !initial.phone;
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
        label="전화번호 (선택)"
        name="phone"
        type="tel"
        inputMode="tel"
        autoComplete="tel-national"
        placeholder="010-0000-0000"
        hint="비워 두어도 됩니다. 학생회 모집에 지원할 때는 필요합니다."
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
              aria-invalid={errors.consent ? true : undefined}
              aria-describedby={errors.consent ? "consent-error" : "consent-detail"}
            />
            개인정보 수집·이용에 동의합니다 (필수)
          </label>
          {errors.consent && (
            <p id="consent-error" className="pl-6 text-danger">{errors.consent}</p>
          )}
          <p id="consent-detail" className="pl-6 text-muted">
            이메일·이름·학번을 로그인과 본인 확인, 학생회 연락(문의 처리, 행사
            안내)에 쓰고 계정을 삭제할 때까지 보관합니다. 학번은 본인과 회장단만
            봅니다. 동의하지 않을 수 있지만, 그러면 로그인이 필요한 기능을 쓸 수
            없습니다. 학생회 구성원의 이름과 직책은 첫 화면 조직도에 공개됩니다.{" "}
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
      {!askPhoneConsent && <input type="hidden" name="phone_consent" value="on" />}
      {askPhoneConsent && (
        <div className="space-y-2 rounded-xl border border-zinc-200 p-4 text-sm dark:border-zinc-800">
          <label className="flex items-start gap-2 font-medium">
            <input
              type="checkbox"
              name="phone_consent"
              aria-invalid={errors.phone_consent ? true : undefined}
              aria-describedby={errors.phone_consent ? "phone-consent-error" : "phone-consent-detail"}
            />
            전화번호 수집·이용에 동의합니다 (선택)
          </label>
          {errors.phone_consent && (
            <p id="phone-consent-error" className="pl-6 text-danger">{errors.phone_consent}</p>
          )}
          <p id="phone-consent-detail" className="pl-6 text-muted">
            학생회가 전화로 연락할 때 쓰고, 지우거나 계정을 삭제할 때까지
            보관합니다. 본인과 회장단만 봅니다. 동의하지 않아도 모집 지원을 뺀
            다른 기능은 그대로 쓸 수 있습니다.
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
