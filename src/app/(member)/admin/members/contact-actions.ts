"use server";

import { refresh } from "next/cache";
import { ADMIN_ROUTES } from "@/lib/admin/routes";
import { requireMember } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import {
  actionFailure,
  actionSuccess,
  rpcErrorMessage,
  type ActionState,
} from "@/lib/actions/result";

// 쓰기 권한은 DB RLS가 다시 검사한다(진행 중인 기수 회장단만).
// 연락망은 학생회 명단 화면 안에 있다. 회장단만
const ROUTE = {
  href: ADMIN_ROUTES.members.href,
  roles: ["EXECUTIVE"] as const,
};

function fields(data: FormData) {
  const text = (key: string) => String(data.get(key) ?? "").trim();
  const name = text("name");
  const digits = text("phone").replace(/[^0-9]/g, "");
  if (!name) return { error: actionFailure("이름을 입력해 주세요.") };
  if (digits && !/^010[0-9]{8}$/.test(digits))
    return {
      error: actionFailure(
        "전화번호는 010으로 시작하는 11자리로 입력해 주세요.",
      ),
    };
  const studentNo = text("studentNo").replace(/[^0-9]/g, "");
  if (studentNo.length > 12)
    return { error: actionFailure("학번은 숫자 12자리까지 입력해 주세요.") };
  const role = text("role");
  if (role && !["EXECUTIVE", "DIRECTOR", "MEMBER"].includes(role))
    return { error: actionFailure("역할을 다시 골라 주세요.") };
  return {
    value: {
      name,
      student_no: studentNo,
      role: (role || null) as "EXECUTIVE" | "DIRECTOR" | "MEMBER" | null,
      department: text("department"),
      position: text("position"),
      phone: digits
        ? `${digits.slice(0, 3)}-${digits.slice(3, 7)}-${digits.slice(7)}`
        : "",
      email: text("email"),
      memo: text("memo"),
    },
  };
}

export async function createContact(
  _previous: ActionState,
  data: FormData,
): Promise<ActionState> {
  await requireMember(ROUTE.href, ROUTE.roles);
  const termId = String(data.get("termId") ?? "");
  const parsed = fields(data);
  if (parsed.error) return parsed.error;
  const supabase = await createClient();
  const { error } = await supabase
    .from("council_contacts")
    .insert({ term_id: termId, ...parsed.value });
  if (error) return actionFailure(rpcErrorMessage(error));
  refresh();
  return actionSuccess("명단에 추가했습니다.");
}

export async function updateContact(
  _previous: ActionState,
  data: FormData,
): Promise<ActionState> {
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
  return actionSuccess("고쳤습니다.");
}

export async function deleteContact(
  _previous: ActionState,
  data: FormData,
): Promise<ActionState> {
  await requireMember(ROUTE.href, ROUTE.roles);
  const supabase = await createClient();
  const { error, count } = await supabase
    .from("council_contacts")
    .delete({ count: "exact" })
    .eq("id", String(data.get("id") ?? ""));
  if (error) return actionFailure(rpcErrorMessage(error));
  if (!count) return actionFailure("연락처를 찾지 못했습니다.");
  refresh();
  return actionSuccess("명단에서 지웠습니다.");
}

// 사이트가 생기기 전 기수를 기록용(이미 끝난 기수)으로 만든다. 번호 규칙은 DB 함수가 검사한다
export async function addPastTerm(
  _previous: ActionState,
  data: FormData,
): Promise<ActionState> {
  await requireMember(ROUTE.href, ROUTE.roles);
  const name = String(data.get("name") ?? "").trim();
  const generation = Number(data.get("generation"));
  if (!name) return actionFailure("기수 이름을 입력해 주세요.");
  if (!Number.isInteger(generation))
    return actionFailure("기수 번호를 숫자로 입력해 주세요.");
  const supabase = await createClient();
  const { error } = await supabase.rpc("add_past_term", {
    p_name: name,
    p_generation: generation,
  });
  if (error) return actionFailure(rpcErrorMessage(error));
  refresh();
  return actionSuccess(
    "지난 기수를 추가했습니다. 위쪽 연도 배지에서 고를 수 있습니다.",
  );
}
