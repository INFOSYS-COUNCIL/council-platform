"use server";

import { refresh } from "next/cache";
import { ADMIN_ROUTES } from "@/lib/admin/routes";
import { requireMember } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { actionFailure, actionSuccess, rpcErrorMessage, type ActionState } from "@/lib/actions/result";

const ROUTE = ADMIN_ROUTES.departments;
function fields(data: FormData) {
  const name = String(data.get("name") ?? "").trim();
  if (!name) return { error: actionFailure("입력값을 확인해 주세요.", { name: "이름을 입력해 주세요." }) };
  return { name };
}

export async function createItem(_previous: ActionState, data: FormData): Promise<ActionState> {
  const membership = await requireMember(ROUTE.href, ROUTE.roles);
  const value = fields(data);
  if (value.error) return value.error;
  const supabase = await createClient();
  // 새 항목은 맨 뒤에 둔다. 순서는 목록에서 끌어서 바꾼다
  const { data: last } = await supabase.from("departments").select("sort_order").eq("term_id", membership.termId).order("sort_order", { ascending: false }).limit(1).maybeSingle();
  const { error } = await supabase.rpc("create_department", { p_term_id: membership.termId, p_name: value.name!, p_sort_order: (last?.sort_order ?? 0) + 1 });
  if (error) return actionFailure(rpcErrorMessage(error));
  refresh();
  return actionSuccess("부서를 추가했습니다.");
}

export async function updateItem(_previous: ActionState, data: FormData): Promise<ActionState> {
  await requireMember(ROUTE.href, ROUTE.roles);
  const value = fields(data);
  if (value.error) return value.error;
  const id = String(data.get("id") ?? "");
  if (!id) return actionFailure("대상을 확인해 주세요.");
  const supabase = await createClient();
  const { error } = await supabase.rpc("update_department", { p_department_id: id, p_name: value.name!, p_sort_order: null as unknown as number });
  if (error) return actionFailure(rpcErrorMessage(error));
  refresh();
  return actionSuccess("부서를 변경했습니다.");
}

export async function setItemActive(_previous: ActionState, data: FormData): Promise<ActionState> {
  await requireMember(ROUTE.href, ROUTE.roles);
  const id = String(data.get("id") ?? "");
  const active = String(data.get("active") ?? "");
  if (!id || !["true", "false"].includes(active)) return actionFailure("요청을 확인해 주세요.");
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_department_active", { p_department_id: id, p_active: active === "true" });
  if (error) return actionFailure(rpcErrorMessage(error));
  refresh();
  return actionSuccess(active === "true" ? "부서를 다시 사용합니다." : "부서를 비활성화했습니다.");
}

// 삭제: 아무도 쓰지 않는 항목만 지워진다. 쓰는 곳이 있으면 DB 함수가 사용 중지하라고 알린다.
export async function deleteItem(_previous: ActionState, data: FormData): Promise<ActionState> {
  await requireMember(ROUTE.href, ROUTE.roles);
  const id = String(data.get("id") ?? "");
  if (!id) return actionFailure("대상을 확인해 주세요.");
  const supabase = await createClient();
  const { error } = await supabase.rpc("delete_department", { p_department_id: id });
  if (error) return actionFailure(rpcErrorMessage(error));
  refresh();
  return actionSuccess("부서을(를) 삭제했습니다.");
}

// 목록에서 끌어 놓은 순서를 저장한다(ids는 그 기수 항목 전부)
export async function reorderItems(ids: string[]): Promise<ActionState> {
  await requireMember(ROUTE.href, ROUTE.roles);
  if (!Array.isArray(ids) || !ids.every((id) => typeof id === "string")) return actionFailure("요청을 확인해 주세요.");
  const supabase = await createClient();
  const { error } = await supabase.rpc("reorder_departments", { p_ids: ids });
  if (error) return actionFailure(rpcErrorMessage(error));
  refresh();
  return actionSuccess("순서를 바꿨습니다.");
}
