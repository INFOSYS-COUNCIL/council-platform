"use server";

import { redirect } from "next/navigation";
import { actionFailure, rpcErrorMessage, type ActionState } from "@/lib/actions/result";
import { requireUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

// 내 계정 삭제. 활동 중인 구성원인지와 지울 범위는 DB 함수(delete_account)가 정한다
export async function deleteMyAccount(): Promise<ActionState> {
  const userId = await requireUser("/me");
  const supabase = await createClient();
  const { error } = await supabase.rpc("delete_account", { p_user_id: userId });
  if (error) return actionFailure(rpcErrorMessage(error));
  // 계정은 이미 없으므로 이 브라우저의 로그인 쿠키만 지운다
  await supabase.auth.signOut({ scope: "local" });
  redirect("/login?deleted=1");
}
