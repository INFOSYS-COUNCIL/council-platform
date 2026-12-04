"use server";

import { refresh } from "next/cache";
import { ADMIN_ROUTES } from "@/lib/admin/routes";
import { requireMember } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { actionFailure, actionSuccess, rpcErrorMessage, type ActionState } from "@/lib/actions/result";

// 쓰기 권한은 DB RLS가 다시 검사한다(진행 중인 기수 회장단만).
const ROUTE = ADMIN_ROUTES.contacts;

function fields(data: FormData) {
  const text = (key: string) => String(data.get(key) ?? "").trim();
  const name = text("name");
  const digits = text("phone").replace(/[^0-9]/g, "");
  if (!name) return { error: actionFailure("이름을 입력해 주세요.") };
  if (digits && !/^010[0-9]{8}$/.test(digits))
    return { error: actionFailure("전화번호는 010으로 시작하는 11자리로 입력해 주세요.") };
  return {
    value: {
      name,
      department: text("department"),
      position: text("position"),
      phone: digits ? `${digits.slice(0, 3)}-${digits.slice(3, 7)}-${digits.slice(7)}` : "",
      email: text("email"),
      memo: text("memo"),
    },
  };
}

export async function createContact(_previous: ActionState, data: FormData): Promise<ActionState> {
  await requireMember(ROUTE.href, ROUTE.roles);
  const termId = String(data.get("termId") ?? "");
  const parsed = fields(data);
  if (parsed.error) return parsed.error;
  const supabase = await createClient();
  const { error } = await supabase.from("council_contacts").insert({ term_id: termId, ...parsed.value });
  if (error) return actionFailure(rpcErrorMessage(error));
  refresh();
  return actionSuccess("연락처를 등록했습니다.");
}

export async function updateContact(_previous: ActionState, data: FormData): Promise<ActionState> {
  await requireMember(ROUTE.href, ROUTE.roles);
  const parsed = fields(data);
  if (parsed.error) return parsed.error;
  const supabase = await createClient();
  const { error, count } = await supabase
    .from("council_contacts")
    .update(parsed.value, { count: "exact" })
    .eq("id", String(data.get("id") ?? ""));
  if (error) return actionFailure(rpcErrorMessage(error));
  if (!count) return actionFailure("연락처를 찾지 못했습니다.");
  refresh();
  return actionSuccess("연락처를 고쳤습니다.");
}

export async function deleteContact(_previous: ActionState, data: FormData): Promise<ActionState> {
  await requireMember(ROUTE.href, ROUTE.roles);
  const supabase = await createClient();
  const { error, count } = await supabase
    .from("council_contacts")
    .delete({ count: "exact" })
    .eq("id", String(data.get("id") ?? ""));
  if (error) return actionFailure(rpcErrorMessage(error));
  if (!count) return actionFailure("연락처를 찾지 못했습니다.");
  refresh();
  return actionSuccess("연락처를 지웠습니다.");
}
