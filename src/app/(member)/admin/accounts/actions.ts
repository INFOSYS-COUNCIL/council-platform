"use server";

import { refresh } from "next/cache";
import { actionFailure, actionSuccess, rpcErrorMessage, type ActionState } from "@/lib/actions/result";
import { ADMIN_ROUTES } from "@/lib/admin/routes";
import { requireMember } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

const ROUTE = ADMIN_ROUTES.accounts;

// 졸업 등으로 로그인할 수 없는 사람의 삭제 요청을 회장단이 대신 처리한다. 권한은 DB 함수가 다시 검사한다
export async function deleteAccount(_previous: ActionState, form: FormData): Promise<ActionState> {
  await requireMember(ROUTE.href, ROUTE.roles);
  const supabase = await createClient();
  const { error } = await supabase.rpc("delete_account", { p_user_id: String(form.get("userId") ?? "") });
  if (error) return actionFailure(rpcErrorMessage(error));
  refresh();
  return actionSuccess("계정을 삭제했습니다.");
}
