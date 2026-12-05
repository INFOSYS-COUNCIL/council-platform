"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { actionFailure, actionSuccess, rpcErrorMessage, type ActionState } from "@/lib/actions/result";
import { homePathFor } from "@/lib/auth/home";
import { safeNextPath } from "@/lib/auth/redirect";
import { PRIVACY_VERSION } from "@/lib/auth/private-info";
import { getRealMembership, requireUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

const text = (form: FormData, name: string) => String(form.get(name) ?? "").trim();

// 이름·학번·전화번호 저장. 형식 검사와 저장은 DB 함수(save_my_private_info)가 다시 한다.
// welcome: 처음 입력이면 저장 뒤 첫 화면으로, 아니면(내 계정) 그 자리에서 다시 그린다
export async function savePrivateInfo(_prev: ActionState, form: FormData): Promise<ActionState> {
  await requireUser("/welcome");
  const name = text(form, "full_name");
  const studentNo = text(form, "student_no");
  const phone = text(form, "phone");
  const fieldErrors: Record<string, string> = {};
  if (name.length < 1 || name.length > 30) fieldErrors.full_name = "이름은 1~30자로 입력해 주세요.";
  if (!/^[0-9]{10}$/.test(studentNo)) fieldErrors.student_no = "학번은 숫자 10자리로 입력해 주세요.";
  if (!/^010[0-9]{8}$/.test(phone.replace(/[^0-9]/g, ""))) fieldErrors.phone = "010으로 시작하는 11자리 번호를 입력해 주세요.";
  if (form.get("consent") !== "on") fieldErrors.consent = "개인정보 수집·이용에 동의해야 이용할 수 있습니다.";
  if (Object.keys(fieldErrors).length) return actionFailure("입력한 내용을 확인해 주세요.", fieldErrors);

  const supabase = await createClient();
  const { error } = await supabase.rpc("save_my_private_info", {
    p_full_name: name,
    p_student_no: studentNo,
    p_phone: phone,
    p_consent_version: PRIVACY_VERSION,
  });
  if (error) return actionFailure(rpcErrorMessage(error));
  if (form.get("welcome") === "1")
    redirect(safeNextPath(text(form, "next"), "") || homePathFor(!!(await getRealMembership())));
  refresh();
  return actionSuccess("저장했습니다.");
}
