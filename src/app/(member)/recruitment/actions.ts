"use server";

import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { requireRecruitmentAccess } from "./access";
import { readAnswers } from "@/lib/recruitment-answers";
import { formatDateTime, seoulLocalToIso } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";
import {
  actionFailure,
  actionSuccess,
  rpcErrorMessage,
  type ActionState,
} from "@/lib/actions/result";
import type { Database } from "@/lib/supabase/database.types";

// 화면 접근만 여기서 본다. 누가 무엇을 할 수 있는지는 DB 함수가 검사한다(회장단·열람자·국장)
const text = (data: FormData, key: string) =>
  String(data.get(key) ?? "").trim();
// 비어 있으면 null(새로 만들기·합격 국 없음). 생성된 타입은 함수 인자에 null을 표시하지 않는다
const optionalId = (data: FormData, key: string) =>
  (text(data, key) || null) as string;

async function rpc<T>(
  call: (s: Awaited<ReturnType<typeof createClient>>) => PromiseLike<{
    data: T;
    error: { code?: string; message?: string } | null;
  }>,
) {
  await requireRecruitmentAccess("/recruitment");
  return call(await createClient());
}

function done(
  error: { code?: string; message?: string } | null,
  message: string,
): ActionState {
  if (error) return actionFailure(rpcErrorMessage(error));
  refresh();
  return actionSuccess(message);
}

export async function saveRecruitment(
  _previous: ActionState,
  data: FormData,
): Promise<ActionState> {
  const startsAt = seoulLocalToIso(text(data, "startsAt"));
  const endsAt = seoulLocalToIso(text(data, "endsAt"));
  if (!startsAt || !endsAt)
    return actionFailure("접수 시작과 마감 시각을 골라 주세요.");
  const id = optionalId(data, "id");
  const { data: newId, error } = await rpc((s) =>
    s.rpc("save_recruitment", {
      p_id: id,
      p_term_id: text(data, "termId"),
      p_title: text(data, "title"),
      p_description: text(data, "description"),
      p_starts_at: startsAt,
      p_ends_at: endsAt,
    }),
  );
  if (error) return actionFailure(rpcErrorMessage(error));
  if (id) {
    refresh();
    return actionSuccess("공고를 저장했습니다.");
  }
  // 새 공고: 고른 모집 국과 열람자를 바로 넣는다. 못 넣은 것은 설정 화면에서 개수로 알린다
  const supabase = await createClient();
  const depts = data.getAll("departments").map(String).filter(Boolean);
  const emails = data.getAll("viewers").map(String).filter(Boolean);
  let failed = 0;
  for (const [i, name] of depts.entries()) {
    const { error: e } = await supabase.rpc("save_recruitment_department", {
      p_recruitment_id: newId as string,
      p_id: null as unknown as string,
      p_name: name,
      p_description: "",
      p_sort_order: i + 1,
    });
    if (e) failed++;
  }
  for (const email of emails) {
    const { error: e } = await supabase.rpc("add_recruitment_viewer", {
      p_recruitment_id: newId as string,
      p_email: email,
    });
    if (e) failed++;
  }
  redirect(
    failed
      ? `/recruitment/${newId}/settings?failed=${failed}`
      : `/recruitment/${newId}`,
  );
}

export async function reorderDepartments(ids: string[]): Promise<ActionState> {
  if (!Array.isArray(ids) || !ids.every((id) => typeof id === "string"))
    return actionFailure("요청을 확인해 주세요.");
  const { error } = await rpc((s) =>
    s.rpc("reorder_recruitment_departments", { p_ids: ids }),
  );
  return done(error, "순서를 바꿨습니다.");
}

export async function saveDepartment(
  _previous: ActionState,
  data: FormData,
): Promise<ActionState> {
  const { error } = await rpc((s) =>
    s.rpc("save_recruitment_department", {
      p_recruitment_id: text(data, "recruitmentId"),
      p_id: optionalId(data, "id"),
      p_name: text(data, "name"),
      p_description: text(data, "description"),
      p_sort_order: Number(data.get("sortOrder") ?? 0) || 0,
    }),
  );
  return done(error, "모집 국을 저장했습니다.");
}

export async function deleteDepartment(
  _previous: ActionState,
  data: FormData,
): Promise<ActionState> {
  const { error } = await rpc((s) =>
    s.rpc("delete_recruitment_department", { p_id: text(data, "id") }),
  );
  return done(error, "모집 국을 지웠습니다.");
}

export async function saveQuestion(
  _previous: ActionState,
  data: FormData,
): Promise<ActionState> {
  const { error } = await rpc((s) =>
    s.rpc("save_recruitment_question", {
      p_recruitment_id: text(data, "recruitmentId"),
      p_id: optionalId(data, "id"),
      p_label: text(data, "label"),
      p_description: text(data, "description"),
      p_kind: text(
        data,
        "kind",
      ) as Database["public"]["Enums"]["recruitment_question_kind"],
      p_required: data.get("required") === "on",
      p_max_length: Number(data.get("maxLength")) || 1000,
      p_options: data.getAll("options").map(String),
    }),
  );
  return done(error, "질문을 저장했습니다.");
}

// 구글 폼처럼 빈 질문 카드를 맨 뒤에 하나 만든다
export async function addQuestion(
  _previous: ActionState,
  data: FormData,
): Promise<ActionState> {
  const { error } = await rpc((s) =>
    s.rpc("save_recruitment_question", {
      p_recruitment_id: text(data, "recruitmentId"),
      p_id: null as unknown as string,
      p_label: "제목 없는 질문",
      p_description: "",
      p_kind: "LONG",
      p_required: true,
      p_max_length: 1000,
      p_options: [],
    }),
  );
  return done(error, "질문을 추가했습니다. 카드에서 내용을 고쳐 저장하세요.");
}

// 끌어 놓은 순서를 저장한다(ids는 그 목록 항목 전부)
export async function reorderQuestions(ids: string[]): Promise<ActionState> {
  if (!Array.isArray(ids) || !ids.every((id) => typeof id === "string"))
    return actionFailure("요청을 확인해 주세요.");
  const { error } = await rpc((s) =>
    s.rpc("reorder_recruitment_questions", { p_ids: ids }),
  );
  return done(error, "순서를 바꿨습니다.");
}

export async function deleteQuestion(
  _previous: ActionState,
  data: FormData,
): Promise<ActionState> {
  const { error } = await rpc((s) =>
    s.rpc("delete_recruitment_question", { p_id: text(data, "id") }),
  );
  return done(error, "질문을 지웠습니다.");
}

export async function importDepartments(
  _previous: ActionState,
  data: FormData,
): Promise<ActionState> {
  const { data: count, error } = await rpc((s) =>
    s.rpc("import_recruitment_departments", {
      p_recruitment_id: text(data, "recruitmentId"),
      p_term_id: text(data, "termId"),
    }),
  );
  return done(
    error,
    count
      ? `${count}개 국을 불러왔습니다.`
      : "새로 불러올 국이 없습니다(이미 있는 이름은 건너뜁니다).",
  );
}

export async function importQuestions(
  _previous: ActionState,
  data: FormData,
): Promise<ActionState> {
  const { data: count, error } = await rpc((s) =>
    s.rpc("import_recruitment_questions", {
      p_recruitment_id: text(data, "recruitmentId"),
      p_source_id: text(data, "sourceId"),
    }),
  );
  return done(
    error,
    count
      ? `질문 ${count}개를 불러왔습니다.`
      : "새로 불러올 질문이 없습니다(같은 질문은 건너뜁니다).",
  );
}

const STATUS_MESSAGES: Record<string, string> = {
  publish: "공고를 게시했습니다. 접수 기간이 되면 학생들이 지원할 수 있습니다.",
  close: "접수를 마감했습니다.",
  cancel: "모집을 취소했습니다.",
  unpublish: "작성 중으로 되돌렸습니다.",
  unpublish_results: "결과 공개를 되돌렸습니다. 면접 중으로 돌아갔습니다.",
};

export async function reopenRecruitment(
  _previous: ActionState,
  data: FormData,
): Promise<ActionState> {
  const endsAt = seoulLocalToIso(text(data, "endsAt"));
  if (!endsAt) return actionFailure("새 마감 시각을 골라 주세요.");
  const { error } = await rpc((s) =>
    s.rpc("reopen_recruitment", { p_id: text(data, "id"), p_ends_at: endsAt }),
  );
  return done(error, "접수를 다시 열었습니다.");
}

export async function setStatus(
  _previous: ActionState,
  data: FormData,
): Promise<ActionState> {
  const action = text(data, "action");
  const { error } = await rpc((s) =>
    s.rpc("set_recruitment_status", {
      p_id: text(data, "id"),
      p_action: action,
    }),
  );
  return done(error, STATUS_MESSAGES[action] ?? "처리했습니다.");
}

// 결과 공개 뒤 모집을 완전히 마감하거나(ended=1) 되돌린다
export async function setEnded(
  _previous: ActionState,
  data: FormData,
): Promise<ActionState> {
  const ended = text(data, "ended") === "1";
  const { error } = await rpc((s) =>
    s.rpc("set_recruitment_ended", { p_id: text(data, "id"), p_ended: ended }),
  );
  return done(
    error,
    ended ? "모집을 종료했습니다." : "종료를 되돌렸습니다. 결과 공개 상태입니다.",
  );
}

export async function addReview(
  _previous: ActionState,
  data: FormData,
): Promise<ActionState> {
  const { error } = await rpc((s) =>
    s.rpc("add_recruitment_review", {
      p_application_id: text(data, "applicationId"),
      p_body: text(data, "body"),
    }),
  );
  return done(error, "메모를 남겼습니다.");
}

export async function publishResults(
  _previous: ActionState,
  data: FormData,
): Promise<ActionState> {
  // 비우면 바로 공개한다
  const at = text(data, "publishAt");
  const publishAt = at ? seoulLocalToIso(at) : null;
  if (at && !publishAt) return actionFailure("공개 시각을 다시 골라 주세요.");
  const { error } = await rpc((s) =>
    s.rpc("publish_recruitment_results", {
      p_id: text(data, "id"),
      ...(publishAt ? { p_at: publishAt } : {}),
    }),
  );
  return done(
    error,
    publishAt && new Date(publishAt) > new Date()
      ? `결과 공개 시각을 ${formatDateTime(publishAt)}(으)로 정했습니다.`
      : "결과를 공개했습니다. 지원자가 모집 화면에서 자기 결과를 봅니다.",
  );
}

export async function registerPassed(
  _previous: ActionState,
  data: FormData,
): Promise<ActionState> {
  // 체크한 사람만. 비어 있으면 DB 함수가 전원을 등록하므로 여기서 막는다
  const ids = data.getAll("app").map(String).filter(Boolean);
  if (ids.length === 0) return actionFailure("등록할 합격자를 골라 주세요.");
  const { data: counts, error } = await rpc((s) =>
    s.rpc("register_recruitment_passed", {
      p_id: text(data, "id"),
      p_application_ids: ids,
    }),
  );
  if (error) return actionFailure(rpcErrorMessage(error));
  const c = counts as {
    registered: number;
    existing: number;
    no_department: number;
  };
  refresh();
  return actionSuccess(
    `${c.registered}명을 학생회 등록 명단에 넣었습니다.` +
      (c.existing
        ? ` 이미 명단에 있는 ${c.existing}명은 건너뛰었습니다.`
        : "") +
      (c.no_department
        ? ` 대상 기수에 같은 이름의 국이 없어 ${c.no_department}명을 건너뛰었습니다(기수 관리에서 부서를 만든 뒤 다시 누르세요).`
        : ""),
  );
}

// 회장단이 지원서를 직접 추가(접수를 놓친 사람). 계정·기간·중복 검사는 DB 함수가 한다
export async function addApplication(
  _previous: ActionState,
  data: FormData,
): Promise<ActionState> {
  const digits = text(data, "phone").replace(/[^0-9]/g, "");
  if (!/^010[0-9]{8}$/.test(digits))
    return actionFailure("전화번호는 010으로 시작하는 11자리로 입력해 주세요.");
  const choices = [text(data, "choice1"), text(data, "choice2")].filter(
    Boolean,
  );
  const { error } = await rpc((s) =>
    s.rpc("add_recruitment_application", {
      p_recruitment_id: text(data, "id"),
      p_email: text(data, "email"),
      p_name: text(data, "name"),
      p_student_no: text(data, "studentNo").replace(/[^0-9]/g, ""),
      p_phone: `${digits.slice(0, 3)}-${digits.slice(3, 7)}-${digits.slice(7)}`,
      p_choices: choices,
      p_answers: readAnswers(data),
    }),
  );
  return done(error, "지원서를 추가했습니다.");
}

export async function addViewer(
  _previous: ActionState,
  data: FormData,
): Promise<ActionState> {
  // 구성원 목록에서 여러 명을 고르거나, 이메일 하나를 직접 적는다
  const emails = [
    ...new Set(
      data
        .getAll("email")
        .map((e) => String(e).trim())
        .filter(Boolean),
    ),
  ];
  if (emails.length === 0) return actionFailure("열람자를 골라 주세요.");
  let firstError: { code?: string; message?: string } | null = null;
  let added = 0;
  for (const email of emails) {
    const { error } = await rpc((s) =>
      s.rpc("add_recruitment_viewer", {
        p_recruitment_id: text(data, "recruitmentId"),
        p_email: email,
      }),
    );
    if (error) firstError ??= error;
    else added++;
  }
  if (added) refresh();
  if (firstError)
    return actionFailure(
      (added
        ? `${added}명은 지정했지만 ${emails.length - added}명은 못 넣었습니다. `
        : "") + rpcErrorMessage(firstError),
    );
  return actionSuccess(`열람자 ${added}명을 지정했습니다.`);
}

export async function removeViewer(
  _previous: ActionState,
  data: FormData,
): Promise<ActionState> {
  const { error } = await rpc((s) =>
    s.rpc("remove_recruitment_viewer", {
      p_recruitment_id: text(data, "recruitmentId"),
      p_user_id: text(data, "userId"),
    }),
  );
  return done(error, "열람자를 뺐습니다.");
}

// ---- 면접 ----

export async function saveInterviewQuestion(
  _previous: ActionState,
  data: FormData,
): Promise<ActionState> {
  const { error } = await rpc((s) =>
    s.rpc("save_recruitment_interview_question", {
      p_recruitment_id: text(data, "recruitmentId"),
      p_id: optionalId(data, "id"),
      p_department_id: optionalId(data, "departmentId"),
      p_application_id: optionalId(data, "applicationId"),
      p_label: text(data, "label"),
    }),
  );
  return done(error, "면접 질문을 저장했습니다.");
}

// 끌어 놓은 순서를 저장한다(ids는 그 목록 항목 전부)
export async function reorderInterviewQuestions(
  ids: string[],
): Promise<ActionState> {
  if (!Array.isArray(ids) || !ids.every((id) => typeof id === "string"))
    return actionFailure("요청을 확인해 주세요.");
  const { error } = await rpc((s) =>
    s.rpc("reorder_recruitment_interview_questions", { p_ids: ids }),
  );
  return done(error, "순서를 바꿨습니다.");
}

export async function deleteInterviewQuestion(
  _previous: ActionState,
  data: FormData,
): Promise<ActionState> {
  const { error } = await rpc((s) =>
    s.rpc("delete_recruitment_interview_question", { p_id: text(data, "id") }),
  );
  return done(error, "면접 질문을 지웠습니다.");
}

export async function importInterviewQuestions(
  _previous: ActionState,
  data: FormData,
): Promise<ActionState> {
  const { data: count, error } = await rpc((s) =>
    s.rpc("import_recruitment_interview_questions", {
      p_recruitment_id: text(data, "recruitmentId"),
      p_source_id: text(data, "sourceId"),
    }),
  );
  return done(
    error,
    count
      ? `면접 질문 ${count}개를 불러왔습니다.`
      : "새로 불러올 질문이 없습니다(같은 질문·없는 국은 건너뜁니다).",
  );
}

export async function saveInterview(
  _previous: ActionState,
  data: FormData,
): Promise<ActionState> {
  const at = text(data, "scheduledAt");
  const scheduledAt = at ? seoulLocalToIso(at) : null;
  if (at && !scheduledAt) return actionFailure("면접 시각을 다시 골라 주세요.");
  const { error } = await rpc((s) =>
    s.rpc("save_recruitment_interview", {
      p_application_id: text(data, "applicationId"),
      p_scheduled_at: scheduledAt as string,
      p_location: text(data, "location"),
    }),
  );
  return done(error, "면접 일정을 저장했습니다.");
}

export async function setInterviewDone(
  _previous: ActionState,
  data: FormData,
): Promise<ActionState> {
  const isDone = data.get("done") === "true";
  const { error } = await rpc((s) =>
    s.rpc("set_recruitment_interview_done", {
      p_application_id: text(data, "applicationId"),
      p_done: isDone,
    }),
  );
  return done(
    error,
    isDone ? "면접 완료로 옮겼습니다." : "면접 전으로 되돌렸습니다.",
  );
}

export async function saveInterviewNote(
  _previous: ActionState,
  data: FormData,
): Promise<ActionState> {
  const { error } = await rpc((s) =>
    s.rpc("save_recruitment_interview_note", {
      p_application_id: text(data, "applicationId"),
      p_question_id: text(data, "questionId"),
      p_body: text(data, "body"),
    }),
  );
  return done(error, "기록을 저장했습니다.");
}

// 보드에서 드래그로 칸을 옮길 때 부른다(폼이 아니라 값으로 받는다)
export async function moveInterviewStage(
  applicationId: string,
  stage: string,
  departmentId?: string,
): Promise<ActionState> {
  const { error } = await rpc((s) =>
    s.rpc("move_recruitment_interview_stage", {
      p_application_id: applicationId,
      p_stage: stage,
      // 합격 부서를 안 고르면 DB가 1지망으로 정한다
      p_department_id: (departmentId || null) as unknown as string,
    }),
  );
  return done(error, "옮겼습니다.");
}
