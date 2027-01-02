"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import {
  actionFailure,
  actionSuccess,
  rpcErrorMessage,
  type ActionState,
  type FieldErrors,
} from "@/lib/actions/result";
import { requireMember } from "@/lib/auth/session";
import { templateState } from "@/lib/meetings/ydoc";
import { parseAclSubject } from "@/lib/org/options";
import { createClient } from "@/lib/supabase/server";
import {
  TASK_CREATE_ROLES,
  TASK_PRIORITY_ORDER,
  TASK_STATUS_ORDER,
  type TaskPriority,
  type TaskStatus,
  type VisibilityMode,
} from "@/lib/tasks/labels";

// 업무 화면의 모든 쓰기. 권한과 값 규칙은 DB 함수가 다시 검사하므로 여기서는
// 입력 형태만 확인하고, 실패하면 함수가 돌려준 한국어 이유를 그대로 보여 준다.

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function text(formData: FormData, name: string): string {
  return String(formData.get(name) ?? "").trim();
}

function optional(formData: FormData, name: string): string | null {
  return text(formData, name) || null;
}

function readTaskFields(formData: FormData) {
  const title = text(formData, "title");
  const priority = text(formData, "priority") as TaskPriority;
  const startDate = optional(formData, "start_date");
  const dueDate = optional(formData, "due_date");
  const assigneeIds = [...new Set(formData.getAll("assignee_ids").map((value) => String(value).trim()))].sort();

  const errors: FieldErrors = {};
  if (assigneeIds.some((id) => !UUID.test(id))) errors.assignee_ids = "담당자 목록을 확인해 주세요.";
  if (title.length < 1 || title.length > 100) errors.title = "제목은 1~100자로 입력해 주세요.";
  if (!TASK_PRIORITY_ORDER.includes(priority)) errors.priority = "우선순위를 선택해 주세요.";
  if (startDate && !DATE.test(startDate)) errors.start_date = "날짜 형식이 올바르지 않습니다.";
  if (dueDate && !DATE.test(dueDate)) errors.due_date = "날짜 형식이 올바르지 않습니다.";
  if (startDate && dueDate && startDate > dueDate) errors.due_date = "마감일은 시작일보다 같거나 늦어야 합니다.";

  return {
    title,
    priority,
    startDate,
    dueDate,
    assigneeIds,
    errors,
  };
}

export async function createTask(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const membership = await requireMember("/tasks/new", TASK_CREATE_ROLES);
  const fields = readTaskFields(formData);
  const departmentId = text(formData, "department_id");
  const visibility = text(formData, "visibility_mode") as VisibilityMode;
  // "NONE" = 담당국 없음(회장단·생성자·담당자·관리 책임자·열람 대상만 본다)
  if (!departmentId) fields.errors.department_id = "담당 국을 선택해 주세요.";
  if (visibility !== "DEFAULT" && visibility !== "RESTRICTED") {
    fields.errors.visibility_mode = "공개 모드를 선택해 주세요.";
  }
  if (Object.keys(fields.errors).length > 0) {
    return actionFailure("입력값을 확인해 주세요.", fields.errors);
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("create_task_with_assignees", {
    p_term_id: membership.termId,
    p_department_id: (departmentId === "NONE" ? null : departmentId) as string,
    p_title: fields.title,
    p_description: text(formData, "description"),
    p_assignee_ids: fields.assigneeIds,
    p_priority: fields.priority,
    p_start_date: fields.startDate ?? undefined,
    p_due_date: fields.dueDate ?? undefined,
    p_visibility_mode: visibility,
  });
  if (error) return actionFailure(rpcErrorMessage(error));

  // 업무 트래커의 창에서 만들면 그 화면에 남아 다음 사람에게 이어서 배분한다
  if (formData.has("stay")) return done(null, "업무를 배분했습니다.");
  refresh();
  redirect(`/tasks/${data.id}`);
}

// 업무 트래커에서 담당자 없는 업무를 배분한다. 오래된 화면에서 눌러 남이 정한 담당자를 덮어쓰지 않게 한 번 더 본다
export async function assignTask(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const { taskId, supabase } = await taskContext(formData);
  const userIds = formData.getAll("assignee_ids").map(String);
  if (userIds.length === 0 || userIds.some((id) => !UUID.test(id))) {
    return actionFailure("담당자를 한 명 이상 선택해 주세요.");
  }
  const { data: assigned, error: readError } = await supabase
    .from("task_assignees")
    .select("user_id")
    .eq("task_id", taskId)
    .limit(1);
  if (readError) return actionFailure("업무를 확인하지 못했습니다. 다시 시도해 주세요.");
  if (assigned.length > 0) return actionFailure("이미 담당자가 정해진 업무입니다. 새로고침해 주세요.");
  const { error } = await supabase.rpc("set_task_assignees", { p_task_id: taskId, p_user_ids: userIds });
  return done(error, "업무를 배분했습니다.");
}

// 아래 함수들은 상세 화면의 폼이 hidden 입력으로 task_id를 보낸다.
async function taskContext(formData: FormData) {
  const taskId = text(formData, "task_id");
  await requireMember(`/tasks/${taskId}`);
  return { taskId, supabase: await createClient() };
}

// 업무 글: 기록 > 페이지와 같은 공동 편집 페이지를 하나 만들어 업무에 연결한다(이미 있으면 그대로).
export async function startTaskPage(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const { taskId, supabase } = await taskContext(formData);
  const initial = templateState([]);
  const { error } = await supabase.rpc("create_task_page", {
    p_task_id: taskId,
    p_state: initial.state,
    p_state_vector: initial.vector,
  });
  return done(error, "업무 글을 시작했습니다. 아래에 내용을 쓰면 자동으로 저장됩니다.");
}

function done(error: { code?: string; message?: string } | null, message: string): ActionState {
  if (error) return actionFailure(rpcErrorMessage(error));
  refresh();
  return actionSuccess(message);
}


// ⋯ 메뉴의 '수정' 하나로 상태·정보·공개 모드·관리 책임자를 함께 고친다.
// 폼에 있는 칸만, 처음 값(orig_*)과 달라진 것만 각 DB 함수로 보낸다. 관리 책임자는 맨 마지막(내 권한이 바뀔 수 있다).
export async function editTask(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const { taskId, supabase } = await taskContext(formData);
  const changed = (name: string) => formData.has(name) && text(formData, name) !== text(formData, `orig_${name}`);

  if (formData.has("title")) {
    const fields = readTaskFields(formData);
    const firstError = Object.values(fields.errors)[0];
    if (firstError) return actionFailure(firstError);
    if (["title", "priority", "start_date", "due_date"].some(changed) || fields.assigneeIds.join(",") !== text(formData, "orig_assignee_ids")) {
      const { error } = await supabase.rpc("update_task_with_assignees", {
        p_task_id: taskId,
        p_title: fields.title,
        p_assignee_ids: fields.assigneeIds,
        p_priority: fields.priority,
        p_start_date: fields.startDate as string,
        p_due_date: fields.dueDate as string,
      });
      if (error) return actionFailure(rpcErrorMessage(error));
    }
  }
  if (changed("status")) {
    const status = text(formData, "status") as TaskStatus;
    if (!TASK_STATUS_ORDER.includes(status)) return actionFailure("상태를 선택해 주세요.");
    const { error } = await supabase.rpc("change_task_status", { p_task_id: taskId, p_status: status });
    if (error) return actionFailure(rpcErrorMessage(error));
  }
  if (changed("visibility_mode")) {
    const mode = text(formData, "visibility_mode") as VisibilityMode;
    if (mode !== "DEFAULT" && mode !== "RESTRICTED") return actionFailure("공개 모드를 선택해 주세요.");
    const { error } = await supabase.rpc("set_task_visibility", { p_task_id: taskId, p_mode: mode });
    if (error) return actionFailure(rpcErrorMessage(error));
  }
  if (changed("manager_id")) {
    const managerId = text(formData, "manager_id");
    if (!managerId) return actionFailure("관리 책임자를 선택해 주세요.");
    const { error } = await supabase.rpc("set_task_manager", { p_task_id: taskId, p_manager_id: managerId });
    if (error) return actionFailure(rpcErrorMessage(error));
  }
  return done(null, "저장했습니다.");
}

// 배지를 눌러 우선순위만 바꾼다. 제목·담당자·날짜는 지금 값 그대로 보낸다(update_task_with_assignees가 권한을 검사)
export async function changeTaskPriority(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const { taskId, supabase } = await taskContext(formData);
  const priority = text(formData, "priority") as TaskPriority;
  if (!TASK_PRIORITY_ORDER.includes(priority)) return actionFailure("우선순위를 선택해 주세요.");
  const { data: task, error: readError } = await supabase
    .from("tasks")
    .select("title, start_date, due_date, assignees:task_assignees(user_id)")
    .eq("id", taskId)
    .maybeSingle();
  if (readError || !task) return actionFailure("업무를 찾을 수 없습니다.");
  const { error } = await supabase.rpc("update_task_with_assignees", {
    p_task_id: taskId,
    p_title: task.title,
    p_assignee_ids: task.assignees.map((a) => a.user_id),
    p_priority: priority,
    p_start_date: task.start_date as string,
    p_due_date: task.due_date as string,
  });
  return done(error, "우선순위를 바꿨습니다.");
}

export async function updateTaskDescription(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const { taskId, supabase } = await taskContext(formData);
  const { error } = await supabase.rpc("update_task_description", {
    p_task_id: taskId,
    p_description: String(formData.get("description") ?? ""),
  });
  return done(error, "설명을 저장했습니다.");
}

export async function changeTaskStatus(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const { taskId, supabase } = await taskContext(formData);
  const status = text(formData, "status") as TaskStatus;
  if (!TASK_STATUS_ORDER.includes(status)) return actionFailure("상태를 선택해 주세요.");
  const { error } = await supabase.rpc("change_task_status", { p_task_id: taskId, p_status: status });
  const message = status === "REVIEW" ? "국장에게 검토를 요청했습니다." : status === "DONE" ? "완료 처리했습니다." : "상태를 바꿨습니다.";
  return done(error, message);
}


// 열람 대상 값은 "DEPARTMENT:<id>", "USER:<id>", "ROLE_GROUP:<그룹>" 하나로 받는다.
export async function addTaskAccessRule(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const { taskId, supabase } = await taskContext(formData);
  const subject = parseAclSubject(text(formData, "subject"));
  if (!subject) return actionFailure("추가할 열람 대상을 선택해 주세요.");
  const { error } = await supabase.rpc("add_task_access_rule", { p_task_id: taskId, ...subject });
  return done(error, "열람 대상을 추가했습니다.");
}

export async function removeTaskAccessRule(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const { supabase } = await taskContext(formData);
  const { error } = await supabase.rpc("remove_task_access_rule", { p_rule_id: text(formData, "rule_id") });
  return done(error, "열람 대상을 뺐습니다.");
}


export async function archiveTask(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const { taskId, supabase } = await taskContext(formData);
  const { error } = await supabase.rpc("archive_task", { p_task_id: taskId });
  return done(error, "업무를 보관했습니다.");
}

export async function restoreTask(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const { taskId, supabase } = await taskContext(formData);
  const { error } = await supabase.rpc("restore_task", { p_task_id: taskId });
  return done(error, "업무를 복원했습니다.");
}

// 삭제: 보관과 같은 권한. 되돌릴 수 없으므로 화면에서 한 번 더 확인한다.
export async function deleteTask(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const { taskId, supabase } = await taskContext(formData);
  const { error } = await supabase.rpc("delete_task", { p_task_id: taskId });
  if (error) return actionFailure(rpcErrorMessage(error));
  refresh();
  redirect("/tasks");
}
