"use server";

import { requireMember } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import {
  actionFailure,
  actionSuccess,
  rpcErrorMessage,
  type ActionState,
} from "@/lib/actions/result";

// 본인의 알림만 읽음으로 바꾼다. id가 없으면 모두 바꾼다.
export async function markNotificationsRead(id?: string): Promise<ActionState> {
  await requireMember("/dashboard");
  const supabase = await createClient();
  const { error } = await supabase.rpc("mark_notifications_read", { p_id: id });
  if (error) return actionFailure(rpcErrorMessage(error));
  return actionSuccess(id ? "" : "모든 알림을 읽음으로 표시했습니다.");
}
