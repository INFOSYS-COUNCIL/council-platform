"use client";

import Link from "next/link";
import {
  startTransition,
  useActionState,
  useState,
  type FormEvent,
} from "react";
import { savePrivateInfo } from "@/app/welcome/actions";
import { TextField } from "@/components/ui/form-field";
import { FormMessage } from "@/components/ui/form-message";
import { FOCUS_RING } from "@/components/ui/link-button";
import { Button } from "@/components/ui/button";
import { initialActionState } from "@/lib/actions/result";

// 브라우저 기본 오류("요청한 형식과 일치시키세요") 대신 무엇이 틀렸는지 알려 준다
function invalidMessage(message: string) {
  return {
    onInvalid: (e: FormEvent<HTMLInputElement>) =>
      e.currentTarget.setCustomValidity(
        e.currentTarget.validity.valueMissing ? "" : message,
      ),
    onInput: (e: FormEvent<HTMLInputElement>) =>
      e.currentTarget.setCustomValidity(""),
  };
}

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
  const errors = state.status === "error" ? state.fieldErrors : undefined;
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
      className="space-y-4"
      // 확인 창이 열린 뒤 칸을 고치면 확인 창을 닫는다(고친 값으로 다시 확인)
      onInput={() => setConfirm(null)}
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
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
        <p className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200">
          <strong>이름과 학번은 저장한 뒤에는 수정할 수 없습니다.</strong>{" "}
          정확히 입력해 주세요. 전화번호는 나중에 내 계정에서 바꿀 수 있습니다.
        </p>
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
        error={errors?.full_name}
      />
      <TextField
        label="학번"
        name="student_no"
        required
        inputMode="numeric"
        pattern="[0-9]{10}"
        maxLength={10}
        autoComplete="off"
        hint={locked ? lockHint : "숫자 10자리"}
        {...invalidMessage("학번은 숫자 10자리로 입력해 주세요.")}
        disabled={locked}
        className={lockedClass}
        defaultValue={initial.studentNo}
        error={errors?.student_no}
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
        error={errors?.phone}
      />
      {!askConsent && <input type="hidden" name="consent" value="on" />}
      {askConsent && (
        <div className="space-y-1 rounded-lg border border-zinc-200 p-3 text-sm dark:border-zinc-800">
          <label className="flex items-start gap-2 font-medium">
            <input
              type="checkbox"
              name="consent"
              required
              defaultChecked={initial.consented}
              onInvalid={(e) =>
                e.currentTarget.setCustomValidity(
                  "개인정보 수집·이용에 동의해 주세요.",
                )
              }
              onChange={(e) => e.currentTarget.setCustomValidity("")}
              className="mt-0.5 size-4 accent-accent"
              aria-describedby="consent-detail"
            />
            개인정보 수집·이용에 동의합니다 (필수)
          </label>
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
          {errors?.consent && (
            <p className="pl-6 text-danger">{errors.consent}</p>
          )}
        </div>
      )}
      <FormMessage state={state} />
      {confirm ? (
        <div
          role="group"
          aria-labelledby="confirm-title"
          className="space-y-3 rounded-lg border border-accent/40 bg-accent/5 p-4 text-sm"
        >
          <p id="confirm-title" className="font-semibold">
            이 정보로 저장할까요? 저장하면 이름·학번은 바꿀 수 없습니다.
          </p>
          <dl className="grid grid-cols-[4rem_1fr] gap-y-1">
            <dt className="text-muted">이름</dt>
            <dd>{String(confirm.get("full_name") ?? "")}</dd>
            <dt className="text-muted">학번</dt>
            <dd>{String(confirm.get("student_no") ?? "")}</dd>
          </dl>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              autoFocus
              disabled={pending}
              aria-busy={pending}
              onClick={() => {
                const data = confirm;
                setConfirm(null);
                startTransition(() => action(data));
              }}
            >
              확인하고 저장
            </Button>
            <Button
              type="button"
              variant="secondary"
              onClick={() => setConfirm(null)}
            >
              다시 고치기
            </Button>
          </div>
        </div>
      ) : (
        <Button type="submit" disabled={pending} aria-busy={pending}>
          {pending ? "저장 중…" : welcome ? "저장하고 시작하기" : "저장"}
        </Button>
      )}
    </form>
  );
}
