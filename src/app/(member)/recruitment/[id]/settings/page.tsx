import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/ui/action-form";
import { Alert } from "@/components/ui/alert";
import { Section } from "@/components/ui/detail";
import { DialogButton } from "@/components/ui/dialog-button";
import {
  SelectField,
  TextareaField,
  TextField,
} from "@/components/ui/form-field";
import { SecondaryLinkButton } from "@/components/ui/link-button";
import { ManageMenu } from "@/components/ui/manage-menu";
import { SortableList } from "@/components/ui/sortable-list";
import { PageHeader } from "@/components/ui/page-header";
import { requireMember } from "@/lib/auth/session";
import { recruitmentPhase } from "@/lib/recruitment";
import { createClient } from "@/lib/supabase/server";
import {
  addViewer,
  deleteDepartment,
  importDepartments,
  removeViewer,
  reorderDepartments,
  saveDepartment,
  saveRecruitment,
} from "../../actions";
import { RecruitmentFields } from "../../recruitment-fields";
import { termOptions } from "../../terms";
import { ViewerPicker } from "./viewer-picker";
import { ROLE_LABELS } from "@/lib/auth/roles";
import { PageSuspense } from "@/components/ui/page-suspense";

export const metadata: Metadata = { title: "모집 설정" };

export default function Page(props: PageProps<"/recruitment/[id]/settings">) {
  return (
    <div className="min-w-0 space-y-6">
      <PageSuspense fallback={<p role="status">불러오는 중…</p>}>
        <Content params={props.params} searchParams={props.searchParams} />
      </PageSuspense>
    </div>
  );
}

type Dept = {
  id: string;
  name: string;
  description: string;
  sort_order: number;
};
// 순서는 목록에서 끌어서 바꾼다. 수정은 지금 순서를 그대로, 새 국은 맨 뒤
function DeptFields({
  rid,
  d,
  nextOrder = 0,
}: {
  rid: string;
  d?: Dept;
  nextOrder?: number;
}) {
  return (
    <>
      <input type="hidden" name="recruitmentId" value={rid} />
      {d && <input type="hidden" name="id" value={d.id} />}
      <TextField
        id={`dn-${d?.id ?? "new"}`}
        label="국 이름"
        name="name"
        required
        maxLength={30}
        defaultValue={d?.name}
        hint="합격자를 학생회에 등록할 때 이 이름의 부서로 들어갑니다. 기수에 없으면 새로 만듭니다."
      />
      <TextareaField
        id={`dd-${d?.id ?? "new"}`}
        label="소개"
        name="description"
        rows={3}
        maxLength={500}
        defaultValue={d?.description}
      />
      <input
        type="hidden"
        name="sortOrder"
        value={d?.sort_order ?? nextOrder}
      />
    </>
  );
}

async function Content({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { id } = await params;
  const failed = Number((await searchParams).failed) || 0;
  // 설정은 회장단만
  const membership = await requireMember(`/recruitment/${id}/settings`, [
    "EXECUTIVE",
  ]);
  const supabase = await createClient();
  const { data: r } = await supabase
    .from("recruitments")
    .select(
      "id, term_id, title, description, status, starts_at, ends_at, results_published_at, ended_at, recruitment_departments(id, name, description, sort_order)",
    )
    .eq("id", id)
    .maybeSingle();
  if (!r) notFound();
  const [
    { data: viewers },
    terms,
    { data: allTerms },
    { data: members },
    { data: deptRows },
  ] = await Promise.all([
    supabase
      .from("recruitment_viewers")
      .select(
        "user_id, profile:profiles!recruitment_viewers_user_id_fkey(display_name, email)",
      )
      .eq("recruitment_id", id),
    termOptions(supabase),
    supabase
      .from("terms")
      .select("id, name, status, generation")
      .neq("status", "DRAFT")
      .order("generation", { ascending: false, nullsFirst: false }),
    // 열람자 고르기 목록: 지금 기수 구성원(회장단은 언제나 보므로 뺀다)
    supabase
      .from("memberships")
      .select(
        "user_id, role, department_id, profile:profiles(email, display_name)",
      )
      .eq("term_id", membership.termId)
      .eq("is_active", true)
      .neq("role", "EXECUTIVE"),
    supabase
      .from("departments")
      .select("id, name")
      .eq("term_id", membership.termId),
  ]);
  const deptOf = new Map((deptRows ?? []).map((d) => [d.id, d.name]));
  const viewerIds = new Set((viewers ?? []).map((v) => v.user_id));
  const people = (members ?? [])
    .filter((m) => m.profile && !viewerIds.has(m.user_id))
    .map((m) => ({
      email: m.profile!.email,
      name: m.profile!.display_name || m.profile!.email,
      detail: [deptOf.get(m.department_id ?? ""), ROLE_LABELS[m.role]]
        .filter(Boolean)
        .join(" · "),
    }))
    .sort((a, b) => a.name.localeCompare(b.name, "ko"));
  const phase = recruitmentPhase(r);
  const editable = phase !== "CANCELED" && phase !== "ENDED";
  const depts = [...r.recruitment_departments].sort(
    (a, b) => a.sort_order - b.sort_order,
  );

  return (
    <>
      <PageHeader
        icon="settings"
        title="모집 설정"
        description={r.title}
        actions={
          <SecondaryLinkButton href={`/recruitment/${r.id}`} icon="arrow-left">
            지원서 목록
          </SecondaryLinkButton>
        }
      />
      {failed > 0 && (
        <Alert>
          모집 국·열람자 중 {failed}개를 넣지 못했습니다. 이름이 겹치거나
          사이트에 로그인한 적 없는 이메일인지 확인해 주세요.
        </Alert>
      )}

      <Section title="공고">
        {editable ? (
          <ActionForm action={saveRecruitment} submitLabel="수정 저장" floating>
            <RecruitmentFields terms={terms} value={r} />
          </ActionForm>
        ) : (
          <p className="text-sm text-muted">{phase === "ENDED"
              ? "종료한 모집은 고칠 수 없습니다. 고치려면 지원서 목록의 진행 메뉴에서 종료를 되돌려 주세요."
              : "취소된 공고는 고칠 수 없습니다."}</p>
        )}
      </Section>

      <div className="grid gap-6 lg:grid-cols-2">
        <Section
          title="모집 국"
          action={
            editable && (
              <div className="flex flex-wrap gap-2">
                <DialogButton
                  label="불러오기"
                  title="기수 부서 불러오기"
                  icon="download"
                >
                  <ActionForm action={importDepartments} submitLabel="불러오기">
                    <input type="hidden" name="recruitmentId" value={r.id} />
                    <SelectField
                      id="import-term"
                      label="기수"
                      name="termId"
                      required
                      options={(allTerms ?? []).map((t) => ({
                        value: t.id,
                        label: `${t.generation ? `제${t.generation}대 · ` : ""}${t.name}${t.status === "ACTIVE" ? " (지금)" : ""}`,
                      }))}
                      defaultValue={
                        allTerms?.find((t) => t.status === "ACTIVE")?.id
                      }
                      hint="그 기수의 부서 이름을 모집 국으로 가져옵니다. 이미 있는 이름은 건너뜁니다."
                    />
                  </ActionForm>
                </DialogButton>
                <DialogButton label="+ 국 추가" title="모집 국 추가">
                  <ActionForm action={saveDepartment} submitLabel="추가">
                    <DeptFields
                      rid={r.id}
                      nextOrder={
                        Math.max(0, ...depts.map((d) => d.sort_order)) + 1
                      }
                    />
                  </ActionForm>
                </DialogButton>
              </div>
            )
          }
        >
          {depts.length === 0 ? (
            <p className="text-sm text-muted">
              모집 국을 하나 이상 넣어야 게시할 수 있습니다.
            </p>
          ) : (
            <SortableList
              disabled={!editable}
              onReorder={reorderDepartments}
              items={depts.map((d) => ({
                id: d.id,
                label: d.name,
                node: (
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-medium">{d.name}</p>
                      {d.description && (
                        <p className="truncate text-sm text-muted">
                          {d.description}
                        </p>
                      )}
                    </div>
                    {editable && (
                      <ManageMenu
                        title="모집 국 관리"
                        subtitle={d.name}
                        items={[
                          {
                            key: "edit",
                            label: "수정",
                            content: (
                              <ActionForm
                                action={saveDepartment}
                                submitLabel="수정 저장"
                              >
                                <DeptFields rid={r.id} d={d} />
                              </ActionForm>
                            ),
                          },
                          {
                            key: "delete",
                            label: "삭제",
                            danger: true,
                            content: (
                              <ActionForm
                                action={deleteDepartment} undo
                                submitLabel="삭제"
                              >
                                <input type="hidden" name="id" value={d.id} />
                                <p className="text-sm">
                                  이 국을 지웁니다. 지망한 지원서가 있으면 지울
                                  수 없습니다.
                                </p>
                              </ActionForm>
                            ),
                          },
                        ]}
                      />
                    )}
                  </div>
                ),
              }))}
            />
          )}
        </Section>

        <Section
          title="열람자"
          action={
            editable && (
              <div className="flex flex-wrap gap-2">
                <DialogButton
                  label="학생회에서 고르기"
                  title="학생회에서 열람자 고르기"
                  variant="secondary"
                >
                  <p className="text-sm text-muted">
                    고른 사람은 이 공고의 모든 지원서를 보고 면접 기록을 남길 수
                    있습니다.
                  </p>
                  <ViewerPicker
                    recruitmentId={r.id}
                    people={people}
                    action={addViewer}
                  />
                </DialogButton>
                <DialogButton label="+ 열람자 추가" title="열람자 추가">
                  <ActionForm action={addViewer} submitLabel="추가">
                    <input type="hidden" name="recruitmentId" value={r.id} />
                    <p className="text-sm text-muted">
                      학생회가 아닌 사람(외부 면접관, 지난 기수 선배 등)도
                      지정할 수 있습니다. 이 공고의 지원서(이름·학번·전화번호
                      포함)를 모두 보게 되니 꼭 필요한 사람만 넣어 주세요.
                    </p>
                    <TextField
                      id="viewer-email"
                      label="학교 이메일"
                      name="email"
                      type="email"
                      required
                      hint="사이트에 한 번 로그인한 계정만 넣을 수 있습니다."
                    />
                  </ActionForm>
                </DialogButton>
              </div>
            )
          }
        >
          {!viewers || viewers.length === 0 ? (
            <p className="text-sm text-muted">
              회장단은 언제나 봅니다. 국장은 자기 국을 지망한 지원서만 봅니다.
            </p>
          ) : (
            <ul className="divide-y divide-zinc-200 dark:divide-zinc-800">
              {viewers.map((v) => (
                <li
                  key={v.user_id}
                  className="flex items-center justify-between gap-2 py-2 text-sm"
                >
                  <span>
                    {v.profile?.display_name}{" "}
                    <span className="text-muted">{v.profile?.email}</span>
                  </span>
                  {editable && (
                    <ActionForm
                      action={removeViewer}
                      submitLabel="빼기"
                      variant="secondary"
                      className=""
                    >
                      <input type="hidden" name="recruitmentId" value={r.id} />
                      <input type="hidden" name="userId" value={v.user_id} />
                    </ActionForm>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Section>
      </div>
    </>
  );
}
