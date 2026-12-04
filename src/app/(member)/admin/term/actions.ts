"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { ADMIN_ROUTES } from "@/lib/admin/routes";
import { requireMember } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { actionFailure, actionSuccess, rpcErrorMessage, type ActionState } from "@/lib/actions/result";

// 권한은 DB 함수가 다시 검사한다(현재 기수 회장단만).
const ROUTE = ADMIN_ROUTES.term;
const text = (data: FormData, key: string) => String(data.get(key) ?? "").trim();

export async function prepareNextTerm(_previous: ActionState, data: FormData): Promise<ActionState> {
  await requireMember(ROUTE.href, ROUTE.roles);
  const name = text(data, "name");
  const generation = Number(text(data, "generation"));
  if (!name) return actionFailure("다음 기수 이름을 입력해 주세요.");
  if (!Number.isInteger(generation) || generation < 1 || generation > 999) return actionFailure("기수 번호는 1~999 사이의 숫자로 입력해 주세요.");
  const supabase = await createClient();
  const { error } = await supabase.rpc("prepare_next_term", { p_name: name, p_generation: generation });
  if (error) return actionFailure(rpcErrorMessage(error));
  refresh();
  return actionSuccess("다음 기수를 준비했습니다. 차기 회장단을 등록해 주세요.");
}

export async function cancelNextTerm(): Promise<ActionState> {
  await requireMember(ROUTE.href, ROUTE.roles);
  const supabase = await createClient();
  const { error } = await supabase.rpc("cancel_next_term");
  if (error) return actionFailure(rpcErrorMessage(error));
  refresh();
  return actionSuccess("다음 기수 준비를 취소했습니다.");
}

export async function addNextExecutive(_previous: ActionState, data: FormData): Promise<ActionState> {
  await requireMember(ROUTE.href, ROUTE.roles);
  const email = text(data, "email");
  if (!email) return actionFailure("학교 이메일을 입력해 주세요.");
  const supabase = await createClient();
  const { error } = await supabase.rpc("add_next_executive", { p_email: email });
  if (error) return actionFailure(rpcErrorMessage(error));
  refresh();
  return actionSuccess("차기 회장단에 등록했습니다. 받은 동의는 다시 받아야 합니다.");
}

export async function removeNextExecutive(_previous: ActionState, data: FormData): Promise<ActionState> {
  await requireMember(ROUTE.href, ROUTE.roles);
  const id = text(data, "id");
  if (!id) return actionFailure("대상을 확인해 주세요.");
  const supabase = await createClient();
  const { error } = await supabase.rpc("remove_next_executive", { p_account_id: id });
  if (error) return actionFailure(rpcErrorMessage(error));
  refresh();
  return actionSuccess("차기 회장단에서 뺐습니다. 받은 동의는 다시 받아야 합니다.");
}

export async function setApproval(_previous: ActionState, data: FormData): Promise<ActionState> {
  await requireMember(ROUTE.href, ROUTE.roles);
  const approve = text(data, "approve") === "true";
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_term_transition_approval", { p_approve: approve });
  if (error) return actionFailure(rpcErrorMessage(error));
  refresh();
  return actionSuccess(approve ? "동의했습니다." : "동의를 취소했습니다.");
}

export async function transitionTerm(_previous: ActionState, data: FormData): Promise<ActionState> {
  await requireMember(ROUTE.href, ROUTE.roles);
  const supabase = await createClient();
  const { error } = await supabase.rpc("transition_term", { p_confirm_name: text(data, "confirmName") });
  if (error) return actionFailure(rpcErrorMessage(error));
  // 넘긴 사람은 이제 이전 기수 회장단이라 이 화면에 들어올 수 없다
  redirect("/");
}
