import type { FieldErrors } from "@/lib/actions/result";

// 이름·학번·전화번호·동의 검사. 입력 화면과 Server Action이 같은 규칙·같은 문장을 쓴다(저장은 DB 함수가 다시 검사한다).
export function privateInfoErrors(form: FormData): FieldErrors {
  const text = (name: string) => String(form.get(name) ?? "").trim();
  const errors: FieldErrors = {};
  const name = text("full_name");
  if (name.length < 1 || name.length > 30) errors.full_name = "이름은 1~30자로 입력해 주세요.";
  if (!/^[0-9]{10}$/.test(text("student_no"))) errors.student_no = "학번은 숫자 10자리로 입력해 주세요.";
  // 전화번호는 선택이라 비워 둘 수 있고, 적었으면 따로 동의를 받는다
  if (text("phone") && !/^010[0-9]{8}$/.test(text("phone").replace(/[^0-9]/g, ""))) errors.phone = "010으로 시작하는 11자리 번호를 입력해 주세요.";
  if (form.get("consent") !== "on") errors.consent = "개인정보 수집·이용에 동의해야 이용할 수 있습니다.";
  if (text("phone") && form.get("phone_consent") !== "on") errors.phone_consent = "전화번호를 저장하려면 동의해 주세요. 원하지 않으면 전화번호를 지워 주세요.";
  return errors;
}
