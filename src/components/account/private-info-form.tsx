"use client";

import Link from "next/link";
import { startTransition, useActionState } from "react";
import { savePrivateInfo } from "@/app/welcome/actions";
import { TextField } from "@/components/ui/form-field";
import { FormMessage } from "@/components/ui/form-message";
import { FOCUS_RING } from "@/components/ui/link-button";
import { Button } from "@/components/ui/button";
import { initialActionState } from "@/lib/actions/result";

// 이름·학번·전화번호 입력과 개인정보 수집 동의. 처음 로그인(welcome)과 내 계정 수정에 함께 쓴다.
export function PrivateInfoForm({
  welcome,
  initial,
}: {
  welcome: boolean;
  initial: { name: string; studentNo: string; phone: string; consented: boolean };
}) {
  const [state, action, pending] = useActionState(savePrivateInfo, initialActionState);
  const errors = state.status === "error" ? state.fieldErrors : undefined;
  return (
    // <form action>은 제출 뒤 입력을 비우므로 직접 제출한다(실패해도 입력이 남게)
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        startTransition(() => action(data));
      }}
    >
      {welcome && <input type="hidden" name="welcome" value="1" />}
      <TextField label="이름" name="full_name" required maxLength={30} autoComplete="name" defaultValue={initial.name} error={errors?.full_name} />
      <TextField
        label="학번"
        name="student_no"
        required
        inputMode="numeric"
        pattern="[0-9]{10}"
        maxLength={10}
        autoComplete="off"
        hint="숫자 10자리"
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
      <div className="space-y-1 rounded-lg border border-zinc-200 p-3 text-sm dark:border-zinc-800">
        <label className="flex items-start gap-2 font-medium">
          <input type="checkbox" name="consent" required defaultChecked={initial.consented} className="mt-0.5 size-4 accent-accent" aria-describedby="consent-detail" />
          개인정보 수집·이용에 동의합니다 (필수)
        </label>
        <p id="consent-detail" className="pl-6 text-muted">
          이름·학번·전화번호를 학생회 연락(건의 처리, 행사 안내)에 씁니다. 학번·전화번호는 본인과 회장단만 봅니다.{" "}
          <Link href="/privacy" target="_blank" className={`underline ${FOCUS_RING}`}>
            개인정보처리방침
          </Link>
        </p>
        {errors?.consent && <p className="pl-6 text-danger">{errors.consent}</p>}
      </div>
      <FormMessage state={state} />
      <Button type="submit" disabled={pending} aria-busy={pending}>
        {pending ? "저장 중…" : welcome ? "저장하고 시작하기" : "저장"}
      </Button>
    </form>
  );
}
