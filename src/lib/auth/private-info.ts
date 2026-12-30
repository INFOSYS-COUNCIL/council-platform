import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUserId } from "./session";

// 처음 로그인할 때 받는 이름·학번·전화번호. 학번·전화번호는 본인과 회장단만 본다(DB RLS).
// 동의 문구가 바뀌면 이 값을 올린다. 예전 값으로 동의한 사람은 다시 동의 화면을 본다.
export const PRIVACY_VERSION = "2026-12-30";

export type PrivateInfo = { studentNo: string; phone: string };

// 로그인하지 않았으면 null, 아직 입력·동의하지 않았으면 "missing"
export const getMyPrivateInfo = cache(async (): Promise<PrivateInfo | "missing" | null> => {
  const userId = await getCurrentUserId();
  if (!userId) return null;
  const supabase = await createClient();
  const { data } = await supabase
    .from("profile_private")
    .select("student_no, phone, consent_version")
    .eq("user_id", userId)
    .maybeSingle();
  if (!data || data.consent_version !== PRIVACY_VERSION) return "missing";
  return { studentNo: data.student_no, phone: data.phone ?? "" };
});
