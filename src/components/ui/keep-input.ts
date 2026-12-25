import { startTransition, type SyntheticEvent } from "react";

// <form action>은 제출이 실패해도 입력을 비운다. 같은 폼의 onSubmit에 넣으면 입력을 그대로 둔다(부록 C.2).
// 제출 중 표시(SubmitButton의 useFormStatus)는 그대로 동작한다.
export function keepInput(formAction: (formData: FormData) => void) {
  return (e: SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    startTransition(() => formAction(formData));
  };
}
