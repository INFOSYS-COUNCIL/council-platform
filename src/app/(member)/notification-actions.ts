"use server";

import { requireUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import {
  actionFailure,
  actionSuccess,
  rpcErrorMessage,
  type ActionState,
} from "@/lib/actions/result";

// 본인의 알림만 읽음으로 바꾼다. id가 없으면 모두 바꾼다.
export async function markNotificationsRead(id?: string): Promise<ActionState> {
  await requireUser("/");
  const supabase = await createClient();
  const { error } = await supabase.rpc("mark_notifications_read", { p_id: id });
  if (error) return actionFailure(rpcErrorMessage(error));
  return actionSuccess(id ? "" : "모든 알림을 읽음으로 표시했습니다.");
}

// 본인의 알림을 지운다. id가 없으면 읽은 알림을 모두 지운다.
export async function deleteNotifications(id?: string): Promise<ActionState> {
  await requireUser("/");
  const supabase = await createClient();
  const { error } = await supabase.rpc("delete_notifications", { p_id: id });
  if (error) return actionFailure(rpcErrorMessage(error));
  return actionSuccess(id ? "알림을 삭제했습니다." : "읽은 알림을 모두 삭제했습니다.");
}
