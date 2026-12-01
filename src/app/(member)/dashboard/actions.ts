"use server";

import { refresh } from "next/cache";
import { requireMember } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import {
  actionFailure,
  actionSuccess,
  rpcErrorMessage,
  type ActionState,
} from "@/lib/actions/result";

// 모두 읽음 동작은 본인의 알림만 변경한다.
export async function markNotificationsRead(): Promise<ActionState> {
  await requireMember("/dashboard");
  const supabase = await createClient();
  const { error } = await supabase.rpc("mark_notifications_read");
  if (error) return actionFailure(rpcErrorMessage(error));
  refresh();
  return actionSuccess("모든 알림을 읽음으로 표시했습니다.");
}
