"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { ADMIN_ROUTES } from "@/lib/admin/routes";
import { requireMember } from "@/lib/auth/session";
import { fromBytea } from "@/lib/meetings/labels";
import { mergedState } from "@/lib/meetings/ydoc";
import { createClient } from "@/lib/supabase/server";
import {
  actionFailure,
  actionSuccess,
  rpcErrorMessage,
  type ActionState,
} from "@/lib/actions/result";

// 권한은 DB 함수가 다시 검사한다(현재 기수 회장단만).
const ROUTE = ADMIN_ROUTES.term;
const text = (data: FormData, key: string) =>
  String(data.get(key) ?? "").trim();

export async function prepareNextTerm(
  _previous: ActionState,
  data: FormData,
): Promise<ActionState> {
  await requireMember(ROUTE.href, ROUTE.roles);
  const name = text(data, "name");
  if (!name) return actionFailure("다음 기수 이름을 입력해 주세요.");
  const supabase = await createClient();
  const { error } = await supabase.rpc("prepare_next_term", { p_name: name });
  if (error) return actionFailure(rpcErrorMessage(error));
  refresh();
  return actionSuccess(
    "다음 기수를 준비했습니다. 차기 회장단을 등록해 주세요.",
  );
}

export async function cancelNextTerm(): Promise<ActionState> {
  await requireMember(ROUTE.href, ROUTE.roles);
  const supabase = await createClient();
  const { error } = await supabase.rpc("cancel_next_term");
  if (error) return actionFailure(rpcErrorMessage(error));
  refresh();
  return actionSuccess("다음 기수 준비를 취소했습니다.");
}

export async function addNextExecutive(
  _previous: ActionState,
  data: FormData,
): Promise<ActionState> {
  await requireMember(ROUTE.href, ROUTE.roles);
  const email = text(data, "email");
  if (!email) return actionFailure("학교 이메일을 입력해 주세요.");
  const supabase = await createClient();
  const { error } = await supabase.rpc("add_next_executive", {
    p_email: email,
  });
  if (error) return actionFailure(rpcErrorMessage(error));
  refresh();
  return actionSuccess(
    "차기 회장단에 등록했습니다. 받은 동의는 다시 받아야 합니다.",
  );
}

export async function removeNextExecutive(
  _previous: ActionState,
  data: FormData,
): Promise<ActionState> {
  await requireMember(ROUTE.href, ROUTE.roles);
  const id = text(data, "id");
  if (!id) return actionFailure("대상을 확인해 주세요.");
  const supabase = await createClient();
  const { error } = await supabase.rpc("remove_next_executive", {
    p_account_id: id,
  });
  if (error) return actionFailure(rpcErrorMessage(error));
  refresh();
  return actionSuccess(
    "차기 회장단에서 뺐습니다. 받은 동의는 다시 받아야 합니다.",
  );
}

export async function setApproval(
  _previous: ActionState,
  data: FormData,
): Promise<ActionState> {
  await requireMember(ROUTE.href, ROUTE.roles);
  const approve = text(data, "approve") === "true";
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_term_transition_approval", {
    p_approve: approve,
  });
  if (error) return actionFailure(rpcErrorMessage(error));
  refresh();
  return actionSuccess(approve ? "동의했습니다." : "동의를 취소했습니다.");
}

const IMPORT_PARTS = [
  "org",
  "meeting_templates",
  "card_templates",
  "finance_forms",
] as const;

// 바로 전 기수에서 고른 것을 복사한다. 표는 DB 함수가 복사하고, 파일과 가이드라인 본문은 여기서 복사한다.
export async function importPreviousTerm(
  _previous: ActionState,
  data: FormData,
): Promise<ActionState> {
  const membership = await requireMember(ROUTE.href, ROUTE.roles);
  const chosen = data.getAll("parts").map(String);
  const parts = IMPORT_PARTS.filter((p) => chosen.includes(p));
  const guides = chosen.includes("guides");
  if (parts.length === 0 && !guides)
    return actionFailure("불러올 것을 하나 이상 골라 주세요.");
  const supabase = await createClient();
  let copied = 0;
  let failedFiles = 0;

  if (parts.length > 0) {
    const { data: result, error } = await supabase.rpc("import_previous_term", {
      p_parts: [...parts],
    });
    if (error) return actionFailure(rpcErrorMessage(error));
    const { counts, files } = result as {
      counts: Record<string, number>;
      files: { bucket: string; from: string; to: string }[];
    };
    copied += Object.values(counts).reduce((a, b) => a + b, 0);
    for (const file of files) {
      const { error: copyError } = await supabase.storage
        .from(file.bucket)
        .copy(file.from, file.to);
      if (copyError) failedFiles++;
    }
  }

  let skippedGuides = 0;
  if (guides) {
    const [{ data: sources, error }, { data: departments }] = await Promise.all(
      [
        supabase.rpc("previous_term_guides"),
        supabase
          .from("departments")
          .select("id, name")
          .eq("term_id", membership.termId)
          .eq("is_active", true),
      ],
    );
    if (error) return actionFailure(rpcErrorMessage(error));
    const departmentId = new Map(
      (departments ?? []).map((d) => [d.name, d.id]),
    );
    for (const guide of sources ?? []) {
      const body = mergedState(
        fromBytea(guide.snapshot),
        (guide.updates ?? []).map(fromBytea),
      );
      const common = {
        p_title: guide.title,
        p_tags: guide.tags,
        p_state: body.state,
        p_state_vector: body.vector,
      };
      const target = guide.is_council_guide
        ? null
        : departmentId.get(guide.department_name);
      // 국별 가이드는 같은 이름 국이 지금 기수에 있어야 만든다(부서를 먼저 불러온다)
      if (!guide.is_council_guide && !target) {
        skippedGuides++;
        continue;
      }
      const { error: guideError } = guide.is_council_guide
        ? await supabase.rpc("create_council_guide", {
            p_term_id: membership.termId,
            ...common,
          })
        : await supabase.rpc("create_guide", {
            p_department_id: target!,
            ...common,
          });
      if (guideError) skippedGuides++;
      else copied++;
    }
  }

  refresh();
  const notes = [
    failedFiles > 0 && `파일 ${failedFiles}개를 복사하지 못했습니다`,
    skippedGuides > 0 &&
      `가이드라인 ${skippedGuides}개는 같은 이름의 국이 없어 건너뛰었습니다`,
  ].filter(Boolean);
  if (notes.length > 0)
    return actionFailure(`${copied}개를 불러왔습니다. ${notes.join(", ")}.`);
  return actionSuccess(
    copied > 0
      ? `${copied}개를 불러왔습니다.`
      : "새로 불러올 것이 없습니다. 같은 이름은 건너뜁니다.",
  );
}

export async function transitionTerm(
  _previous: ActionState,
  data: FormData,
): Promise<ActionState> {
  await requireMember(ROUTE.href, ROUTE.roles);
  const supabase = await createClient();
  const { error } = await supabase.rpc("transition_term", {
    p_confirm_name: text(data, "confirmName"),
  });
  if (error) return actionFailure(rpcErrorMessage(error));
  // 넘긴 사람은 이제 이전 기수 회장단이라 이 화면에 들어올 수 없다
  refresh();
  redirect("/");
}
