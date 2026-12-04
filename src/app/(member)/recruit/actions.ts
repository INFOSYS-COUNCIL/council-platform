"use server";

import { refresh } from "next/cache";
import { requireUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { actionFailure, actionSuccess, rpcErrorMessage, type ActionState } from "@/lib/actions/result";

// 지원·수정. 기간·지망·필수 질문·글자 수·링크 형식은 DB 함수가 다시 검사한다
export async function submitApplication(_previous: ActionState, data: FormData): Promise<ActionState> {
  const id = String(data.get("recruitmentId") ?? "");
  await requireUser(`/recruit/${id}`);
  const choices = [data.get("choice1"), data.get("choice2")].map((v) => String(v ?? "")).filter(Boolean);
  if (choices.length === 0) return actionFailure("1지망을 골라 주세요.");
  const answers: Record<string, string> = {};
  for (const [key, value] of data.entries())
    if (key.startsWith("q:")) answers[key.slice(2)] = String(value);
  // 체크박스(m:)는 고른 값들을 줄바꿈으로 잇는다
  for (const key of new Set([...data.keys()].filter((k) => k.startsWith("m:"))))
    answers[key.slice(2)] = data.getAll(key).map(String).join("\n");
  const supabase = await createClient();
  const { error } = await supabase.rpc("submit_recruitment_application", {
    p_recruitment_id: id,
    p_choices: choices,
    p_answers: answers,
  });
  if (error) return actionFailure(rpcErrorMessage(error));
  refresh();
  return actionSuccess("지원서를 제출했습니다. 마감 전까지 고칠 수 있습니다.");
}

export async function withdrawApplication(_previous: ActionState, data: FormData): Promise<ActionState> {
  const id = String(data.get("recruitmentId") ?? "");
  await requireUser(`/recruit/${id}`);
  const supabase = await createClient();
  const { error } = await supabase.rpc("withdraw_recruitment_application", { p_recruitment_id: id });
  if (error) return actionFailure(rpcErrorMessage(error));
  refresh();
  return actionSuccess("지원을 취소했습니다. 마감 전이면 다시 지원할 수 있습니다.");
}
