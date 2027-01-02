"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import {
  actionFailure,
  actionSuccess,
  rpcErrorMessage,
  type ActionState,
} from "@/lib/actions/result";
import { requireMember } from "@/lib/auth/session";
import { templateState } from "@/lib/meetings/ydoc";
import { folderPath, PAGE_SCOPES, parentFolder, parseTags, type PageScope } from "@/lib/pages/labels";
import { createClient } from "@/lib/supabase/server";

// 페이지 쓰기. 권한과 값 규칙은 DB 함수(create_page·update_page·delete_page)가 다시 검사한다.
// 본문 저장은 회의록과 같이 브라우저가 save_meeting_update를 바로 부른다.

function text(formData: FormData, name: string): string {
  return String(formData.get(name) ?? "").trim();
}

function readScope(formData: FormData) {
  const scope = text(formData, "scope") as PageScope;
  return {
    scope,
    valid: PAGE_SCOPES.includes(scope),
    departmentIds:
      scope === "DEPARTMENTS"
        ? formData.getAll("department_ids").map(String).filter(Boolean)
        : [],
    userIds:
      scope === "USERS"
        ? formData.getAll("user_ids").map(String).filter(Boolean)
        : [],
  };
}

export async function createPage(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const membership = await requireMember("/pages/new");
  const title = text(formData, "title");
  const scope = readScope(formData);
  if (title.length < 1 || title.length > 100)
    return actionFailure("입력값을 확인해 주세요.", {
      title: "제목은 1~100자로 입력해 주세요.",
    });
  if (!scope.valid)
    return actionFailure("입력값을 확인해 주세요.", {
      scope: "공개 범위를 하나 선택해 주세요.",
    });

  const initial = templateState([]);
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("create_page", {
    p_term_id: membership.termId,
    p_title: title,
    p_state: initial.state,
    p_state_vector: initial.vector,
    p_tags: parseTags(text(formData, "tags")),
    p_scope: scope.scope,
    p_department_ids: scope.departmentIds,
    p_user_ids: scope.userIds,
  });
  if (error) return actionFailure(rpcErrorMessage(error));
  refresh();
  redirect(`/pages/${data.id}`);
}

// 편집기의 "/페이지": 빈 페이지를 전체 공개로 만들고 id를 돌려준다(편집기가 그 자리에 링크를 넣는다)
export async function createPageFromEditor(
  title: string,
): Promise<{ id: string } | { error: string }> {
  const membership = await requireMember("/pages");
  const initial = templateState([]);
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("create_page", {
    p_term_id: membership.termId,
    p_title: title.trim().slice(0, 100) || "새 페이지",
    p_state: initial.state,
    p_state_vector: initial.vector,
  });
  if (error) return { error: rpcErrorMessage(error) };
  return { id: data.id };
}

export async function updatePage(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const pageId = text(formData, "page_id");
  await requireMember(`/pages/${pageId}`);
  const scope = readScope(formData);
  if (!scope.valid) return actionFailure("공개 범위를 하나 선택해 주세요.");
  const supabase = await createClient();
  const { error } = await supabase.rpc("update_page", {
    p_page_id: pageId,
    p_title: text(formData, "title"),
    p_tags: parseTags(text(formData, "tags")),
    p_scope: scope.scope,
    p_department_ids: scope.departmentIds,
    p_user_ids: scope.userIds,
  });
  if (error) return actionFailure(rpcErrorMessage(error));
  refresh();
  return actionSuccess("페이지 정보를 저장했습니다.");
}

export async function deletePage(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const pageId = text(formData, "page_id");
  await requireMember(`/pages/${pageId}`);
  const supabase = await createClient();
  const { error } = await supabase.rpc("delete_page", { p_page_id: pageId });
  if (error) return actionFailure(rpcErrorMessage(error));
  if (formData.get("stay")) {
    refresh();
    return actionSuccess("페이지를 삭제했습니다.");
  }
  // 가이드라인 목록에서 지웠으면 그 목록으로 돌아간다(정해진 값만 받는다)
  redirect(text(formData, "back") === "/guides" ? "/guides" : "/pages");
}

export async function createFolder(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const membership = await requireMember("/pages");
  const name = folderPath(text(formData, "name"));
  const path = folderPath(`${text(formData, "parent")}/${name}`);
  if (!name || name.includes(","))
    return actionFailure("폴더 이름을 쉼표 없이 적어 주세요.");
  if (path.length > 100)
    return actionFailure("위 폴더까지 합쳐 100자를 넘을 수 없습니다.");
  const supabase = await createClient();
  const { error } = await supabase
    .from("page_folders")
    .insert({
      term_id: membership.termId,
      path,
      color: text(formData, "color") || null,
    });
  if (error)
    return actionFailure(
      error.code === "23505" ? "이미 있는 폴더입니다." : rpcErrorMessage(error),
    );
  refresh();
  return actionSuccess("폴더를 만들었습니다.");
}

export async function deleteFolder(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const membership = await requireMember("/pages");
  const path = text(formData, "path");
  const supabase = await createClient();
  const { error, count } = await supabase
    .from("page_folders")
    .delete({ count: "exact" })
    .eq("term_id", membership.termId)
    .eq("path", path);
  if (error) return actionFailure(rpcErrorMessage(error));
  if (!count) return actionFailure("폴더를 지울 수 없습니다. 만든 사람과 회장단만 지울 수 있습니다.");
  const parent = parentFolder(path);
  redirect(parent ? `/pages?${new URLSearchParams({ tag: parent })}` : "/pages");
}

// 폴더 이름 바꾸기와 옮기기는 같은 일이다: 안에 든 페이지와 하위 폴더의 경로를 DB가 한 번에 고친다
export async function moveFolder(from: string, to: string): Promise<ActionState> {
  const membership = await requireMember("/pages");
  const supabase = await createClient();
  const { error } = await supabase.rpc("move_page_folder", {
    p_term_id: membership.termId,
    p_from: from,
    p_to: to,
  });
  if (error) return actionFailure(rpcErrorMessage(error));
  refresh();
  return actionSuccess("폴더를 옮겼습니다.");
}

export async function renameFolder(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const path = text(formData, "path");
  const name = text(formData, "name");
  if (!name || /[,/]/.test(name))
    return actionFailure("폴더 이름을 쉼표와 / 없이 적어 주세요.");
  const result = await moveFolder(path, folderPath(`${parentFolder(path)}/${name}`));
  return result.status === "success"
    ? actionSuccess("폴더 이름을 바꿨습니다.")
    : result;
}

export async function setFolderColor(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const membership = await requireMember("/pages");
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_page_folder_color", {
    p_term_id: membership.termId,
    p_path: text(formData, "path"),
    // 빈 값은 기본색(null). 생성된 타입은 null을 받는다고 적지 않는다
    p_color: (text(formData, "color") || null) as string,
  });
  if (error) return actionFailure(rpcErrorMessage(error));
  refresh();
  return actionSuccess("폴더 색을 바꿨습니다.");
}

// from·to가 ""이면 맨 위(폴더 없음)
export async function movePages(
  ids: string[],
  from: string,
  to: string,
): Promise<ActionState> {
  await requireMember("/pages");
  const supabase = await createClient();
  const { error } = await supabase.rpc("move_pages", {
    p_page_ids: ids,
    p_from: from,
    p_to: to,
  });
  if (error) return actionFailure(rpcErrorMessage(error));
  refresh();
  return actionSuccess(`페이지 ${ids.length}개를 옮겼습니다.`);
}
