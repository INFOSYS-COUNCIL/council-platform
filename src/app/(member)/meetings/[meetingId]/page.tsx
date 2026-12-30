import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { ActionForm } from "@/components/ui/action-form";
import { Alert } from "@/components/ui/alert";
import { Badge, MeetingStatusBadge } from "@/components/ui/badge";
import { DialogButton } from "@/components/ui/dialog-button";
import { Section, Skeleton } from "@/components/ui/detail";
import { SelectField, TextField } from "@/components/ui/form-field";
import { SecondaryLinkButton } from "@/components/ui/link-button";
import { DateTimePicker } from "@/components/ui/date-time-picker";
import { ManageMenu, type ManageItem } from "@/components/ui/manage-menu";
import { PageHeader } from "@/components/ui/page-header";
import { getCurrentUserId, requireMember } from "@/lib/auth/session";
import { formatDateTime, isoToSeoulLocal, todayInSeoul } from "@/lib/dates";
import {
  MEETING_CATEGORY_OPTIONS,
  MEETING_SCOPE_LABELS,
  MEETING_STATUS_HELP,
  MEETING_STATUS_LABELS,
  type MeetingScope,
} from "@/lib/meetings/labels";
import { markdownFileName } from "@/lib/meetings/export";
import { byEditAmount } from "@/lib/meetings/edit-stats";
import { fetchEditAmounts, fetchMeetingState } from "@/lib/meetings/queries";
import {
  departmentSelectOptions,
  getTermOrgOptions,
  memberSelectOptions,
} from "@/lib/org/options";
import { createClient } from "@/lib/supabase/server";
import {
  addMeetingEditors,
  changeMeetingStatus,
  deleteMeeting,
  moveMeetingToPage,
  removeMeetingEditor,
  setMeetingAuthor,
  updateMeeting,
} from "../actions";
import { MeetingEditorFields } from "../editor-fields";
import { MeetingScopeFields } from "../scope-fields";
import { MeetingEditor, PreloadEditor } from "./meeting-editor";
import { PageSuspense } from "@/components/ui/page-suspense";

// 브라우저 탭에 회의록 제목을 보인다. 볼 수 없는 사람에게는 RLS가 제목을 주지 않는다
export async function generateMetadata(
  props: PageProps<"/meetings/[meetingId]">,
): Promise<Metadata> {
  await connection(); // 미리 그리지 않고 요청 때 만든다(로그인한 사람마다 다르다)
  const { meetingId } = await props.params;
  const supabase = await createClient();
  const { data } = await supabase
    .from("meeting_minutes")
    .select("title")
    .eq("id", meetingId)
    .maybeSingle();
  return { title: data?.title ?? "회의록" };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function MeetingDetailPage(
  props: PageProps<"/meetings/[meetingId]">,
) {
  return (
    <>
      <PreloadEditor />
      <PageSuspense fallback={<Skeleton />}>
        <MeetingDetail params={props.params} />
      </PageSuspense>
    </>
  );
}

async function MeetingDetail({
  params,
}: {
  params: Promise<{ meetingId: string }>;
}) {
  const { meetingId } = await params;
  const membership = await requireMember(`/meetings/${meetingId}`);
  if (!UUID.test(meetingId)) notFound();
  const me = (await getCurrentUserId())!;

  const supabase = await createClient();
  // 본문은 아래 조회와 함께 시작한다. 볼 수 없는 회의록이면 null이 되고, 아래에서 "찾을 수 없음"으로 끝난다
  const body = Promise.all([
    fetchMeetingState(supabase, meetingId),
    fetchEditAmounts(supabase, meetingId),
  ]).catch(() => null);
  const [meetingResult, editorsResult, rulesResult, org] = await Promise.all([
    supabase
      .from("meeting_minutes")
      .select("*, event:events(id, name)")
      .eq("id", meetingId)
      .maybeSingle(),
    supabase
      .from("meeting_editors")
      .select("user_id")
      .eq("meeting_id", meetingId),
    supabase
      .from("meeting_access_rules")
      .select("subject_type, role_group, department_id")
      .eq("meeting_id", meetingId),
    getTermOrgOptions(membership.termId),
  ]);
  if (meetingResult.error || editorsResult.error || rulesResult.error) {
    return <Alert>불러오지 못했습니다. 새로고침해 주세요.</Alert>;
  }
  const meeting = meetingResult.data;
  if (!meeting) notFound();
  // 페이지는 같은 표에 있다(kind = 'PAGE'). 페이지 화면으로 보낸다
  if (meeting.kind === "PAGE") redirect(`/pages/${meeting.id}`);

  const loaded = await body;
  if (!loaded)
    return <Alert>본문을 불러오지 못했습니다. 새로고침해 주세요.</Alert>;
  const [state, stats] = loaded;

  const nameOf = (id: string) =>
    org.members.find((m) => m.userId === id)?.name ?? "(비활성 구성원)";
  // 편집자 목록: 지정된 편집자만, 많이 고친 사람이 위로. 글자 수는 보이지 않고(수정 압박·부정확, QA 3차)
  // 실제로 편집했는지와 가장 많이 고친 "주 편집자"만 표시한다
  const assignedEditors = new Set(editorsResult.data.map((e) => e.user_id));
  const editorIds = byEditAmount([...assignedEditors], stats);
  const mainEditor = editorIds.find((id) => stats.has(id));
  // 표시용 판정. 실제 검사는 DB 함수(can_edit_meeting·can_manage_meeting·delete_meeting)가 한다.
  // 관리·삭제는 국장과 회장단만(3차 피드백): 회장단, 또는 만든 사람·대표 작성자인 국장.
  const isExecutive = membership.role === "EXECUTIVE";
  const isDirector = membership.role === "DIRECTOR";
  const canManage = isExecutive || (isDirector && meeting.created_by === me);
  const canEdit =
    meeting.status === "DRAFT" && (isExecutive || assignedEditors.has(me));
  const archived = meeting.status === "ARCHIVED";
  const canHandleArchived =
    isExecutive || (isDirector && meeting.author_id === me);
  const canDelete =
    isExecutive ||
    (isDirector && (meeting.created_by === me || meeting.author_id === me));
  const today = todayInSeoul();

  const groupRule = rulesResult.data.find(
    (r) => r.subject_type === "ROLE_GROUP",
  );
  const scopeLabel = groupRule
    ? MEETING_SCOPE_LABELS[
        groupRule.role_group as "ALL_COUNCIL" | "DIRECTORS" | "EXECUTIVES"
      ].label
    : `선택한 국만 · ${rulesResult.data
        .map(
          (r) =>
            org.departments.find((d) => d.id === r.department_id)?.name ??
            "비활성 부서",
        )
        .join(", ")}`;
  const currentScope: MeetingScope =
    (groupRule?.role_group as MeetingScope | undefined) ?? "DEPARTMENTS";
  const currentDepartmentIds = groupRule
    ? []
    : rulesResult.data.flatMap((r) =>
        r.department_id ? [r.department_id] : [],
      );
  const hidden = <input type="hidden" name="meeting_id" value={meeting.id} />;
  const candidates = org.members.filter(
    (m) => m.role !== "EXECUTIVE" && !assignedEditors.has(m.userId),
  );

  // 관리 ⋯ 메뉴: 진행 상태·회의 정보·대표 작성자·삭제를 한곳에 모은다(화면에는 내용만 둔다)
  const manageItems: ManageItem[] = [];
  if (canManage && !archived) {
    manageItems.push(
      {
        key: "edit",
        label: "수정",
        content: (
          <ActionForm action={updateMeeting} submitLabel="저장" closeOnSuccess>
            {hidden}
            <TextField
              label="제목"
              name="title"
              required
              maxLength={100}
              defaultValue={meeting.title}
            />
            <SelectField
              label="구분"
              name="category"
              options={MEETING_CATEGORY_OPTIONS}
              defaultValue={meeting.category}
            />
            <DateTimePicker
              label="회의 일시"
              name="meeting_at"
              required
              defaultValue={isoToSeoulLocal(meeting.meeting_at)}
              hint="한국 시간"
            />
            <input
              type="hidden"
              name="orig_scope"
              value={`${currentScope}:${[...currentDepartmentIds].sort().join(",")}`}
            />
            <MeetingScopeFields
              departments={departmentSelectOptions(org.departments)}
              defaultScope={currentScope}
              defaultDepartmentIds={currentDepartmentIds}
            />
          </ActionForm>
        ),
      },
      {
        key: "author",
        label: "대표 작성자 바꾸기",
        content: (
          <ActionForm
            action={setMeetingAuthor}
            submitLabel="대표 작성자 바꾸기"
            closeOnSuccess
          >
            {hidden}
            <SelectField
              label="대표 작성자"
              name="user_id"
              options={memberSelectOptions(org.members)}
              defaultValue={meeting.author_id}
            />
          </ActionForm>
        ),
      },
      {
        key: "to-page",
        label: "페이지로 옮기기",
        content: (
          <ActionForm action={moveMeetingToPage} submitLabel="페이지로 옮기기">
            {hidden}
            <p className="text-sm">
              본문은 그대로 두고 회의록 목록에서 페이지 목록으로 옮깁니다. 페이지는 볼 수 있는 사람이 모두 고칠 수 있고, 다시 회의록으로 되돌릴 수 없습니다.
            </p>
          </ActionForm>
        ),
      },
      {
        key: "archive",
        label: "보관하기",
        content: (
          <ActionForm action={changeMeetingStatus} submitLabel="보관하기">
            {hidden}
            <input type="hidden" name="status" value="ARCHIVED" />
            <p className="text-sm">
              보관하면 목록의 &quot;보관됨&quot;으로 옮겨지고 본문이 잠겨 읽기만
              할 수 있습니다.
            </p>
          </ActionForm>
        ),
      },
    );
  }
  if (archived && canHandleArchived) {
    manageItems.push({
      key: "reopen",
      label: "보관 풀고 다시 편집하기",
      content: (
        <ActionForm action={changeMeetingStatus} submitLabel="다시 편집하기">
          {hidden}
          <input type="hidden" name="status" value="DRAFT" />
          <p className="text-sm">
            &quot;편집 중&quot;으로 돌아가 다시 고칠 수 있게 됩니다.
          </p>
        </ActionForm>
      ),
    });
  }
  if (canDelete) {
    manageItems.push({
      key: "delete",
      label: "삭제",
      danger: true,
      content: (
        <ActionForm action={deleteMeeting} submitLabel="삭제">
          {hidden}
          <input type="hidden" name="status_tab" value={meeting.status} />
          <p className="text-sm">
            이 회의록을 본문까지 완전히 삭제합니다. 되돌릴 수 없습니다.
          </p>
        </ActionForm>
      ),
    });
  }

  return (
    <div className="space-y-6">
      <PageHeader
        icon="doc"
        title={meeting.title}
        description={[
          `회의 ${formatDateTime(meeting.meeting_at, today)}`,
          `대표 작성자 ${nameOf(meeting.author_id)}`,
          `열람 ${scopeLabel}`,
          meeting.confirmed_at &&
            `최종 확정 ${formatDateTime(meeting.confirmed_at, today)}`,
          meeting.event && "행사를 볼 수 있는 사람만",
        ]
          .filter(Boolean)
          .join(" · ")}
        actions={
          <span className="flex items-center gap-2">
            <MeetingStatusBadge status={meeting.status} />
            <ManageMenu
              title="회의록 관리"
              subtitle={meeting.title}
              items={manageItems}
            />
          </span>
        }
      />
      <p>
        <SecondaryLinkButton icon="arrow-left" href="/meetings">회의록 목록
        </SecondaryLinkButton>
      </p>
      {meeting.status !== "DRAFT" && (
        <Alert tone="info">
          지금 <strong>{MEETING_STATUS_LABELS[meeting.status]}</strong> ·{" "}
          {MEETING_STATUS_HELP[meeting.status]}
        </Alert>
      )}

      <Section title="본문">
        <MeetingEditor
          meetingId={meeting.id}
          initialState={state.state}
          initialSeq={state.lastSeq}
          canEdit={canEdit}
          user={{ id: me, name: nameOf(me) }}
          fileName={markdownFileName(meeting.meeting_at, meeting.title)}
        />
      </Section>

      <Section
        title="편집자"
        action={
          canManage &&
          !archived &&
          candidates.length > 0 && (
            <DialogButton label="+ 편집자 추가">
              <ActionForm
                action={addMeetingEditors}
                submitLabel="편집자 추가"
                closeOnSuccess
              >
                {hidden}
                <MeetingEditorFields members={candidates} />
              </ActionForm>
            </DialogButton>
          )
        }
      >
        <ul className="workspace-list">
          {editorIds.map((id) => (
            <li
              key={id}
              className="flex items-center justify-between gap-2 px-4 py-2"
            >
              <span className="min-w-0 text-sm">
                {nameOf(id)}{" "}
                {id === meeting.author_id && (
                  <Badge tone="muted">대표 작성자</Badge>
                )}
                {id === mainEditor && <Badge tone="info">주 편집자</Badge>}
                <span className="block text-xs text-zinc-600 dark:text-zinc-400">
                  {stats.has(id) ? "편집함" : "아직 편집하지 않음"}
                </span>
              </span>
              {canManage && !archived && id !== meeting.author_id && (
                <ActionForm
                  action={removeMeetingEditor}
                  submitLabel="빼기"
                  variant="secondary"
                >
                  {hidden}
                  <input type="hidden" name="user_id" value={id} />
                </ActionForm>
              )}
            </li>
          ))}
        </ul>
      </Section>
    </div>
  );
}
