import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ActionForm } from "@/components/ui/action-form";
import { Alert } from "@/components/ui/alert";
import { Section } from "@/components/ui/detail";
import { DialogButton } from "@/components/ui/dialog-button";
import { SelectField, TextareaField, TextField } from "@/components/ui/form-field";
import { SecondaryLinkButton } from "@/components/ui/link-button";
import { ManageMenu } from "@/components/ui/manage-menu";
import { SortableList } from "@/components/ui/sortable-list";
import { PageHeader } from "@/components/ui/page-header";
import { requireMember } from "@/lib/auth/session";
import { recruitmentPhase } from "@/lib/recruitment";
import { createClient } from "@/lib/supabase/server";
import { addViewer, deleteDepartment, importDepartments, removeViewer, reorderDepartments, saveDepartment, saveRecruitment } from "../../actions";
import { RecruitmentFields } from "../../recruitment-fields";
import { termOptions } from "../../terms";

export const metadata: Metadata = { title: "모집 설정" };

export default function Page(props: PageProps<"/recruitment/[id]/settings">) {
  return (
    <div className="min-w-0 space-y-6">
      <Suspense fallback={<p role="status">불러오는 중…</p>}>
        <Content params={props.params} searchParams={props.searchParams} />
      </Suspense>
    </div>
  );
}

type Dept = { id: string; name: string; description: string; sort_order: number };
// 순서는 목록에서 끌어서 바꾼다. 수정은 지금 순서를 그대로, 새 국은 맨 뒤
function DeptFields({ rid, d, nextOrder = 0 }: { rid: string; d?: Dept; nextOrder?: number }) {
  return (
    <>
      <input type="hidden" name="recruitmentId" value={rid} />
      {d && <input type="hidden" name="id" value={d.id} />}
      <TextField id={`dn-${d?.id ?? "new"}`} label="국 이름" name="name" required maxLength={30} defaultValue={d?.name} hint="합격자를 학생회에 등록할 때 이 이름의 부서로 들어갑니다. 기수에 없으면 새로 만듭니다." />
      <TextareaField id={`dd-${d?.id ?? "new"}`} label="소개" name="description" rows={3} maxLength={500} defaultValue={d?.description} />
      <input type="hidden" name="sortOrder" value={d?.sort_order ?? nextOrder} />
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
  await requireMember(`/recruitment/${id}/settings`, ["EXECUTIVE"]);
  const supabase = await createClient();
  const { data: r } = await supabase
    .from("recruitments")
    .select("id, term_id, title, description, status, starts_at, ends_at, results_published_at, recruitment_departments(id, name, description, sort_order)")
    .eq("id", id)
    .maybeSingle();
  if (!r) notFound();
  const [{ data: viewers }, terms, { data: allTerms }] = await Promise.all([
    supabase
      .from("recruitment_viewers")
      .select("user_id, profile:profiles!recruitment_viewers_user_id_fkey(display_name, email)")
      .eq("recruitment_id", id),
    termOptions(supabase),
    supabase.from("terms").select("id, name, status, generation").neq("status", "DRAFT").order("generation", { ascending: false, nullsFirst: false }),
  ]);
  const editable = recruitmentPhase(r) !== "CANCELED";
  const depts = [...r.recruitment_departments].sort((a, b) => a.sort_order - b.sort_order);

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
      {failed > 0 && <Alert>모집 국·열람자 중 {failed}개를 넣지 못했습니다. 이름이 겹치거나 지금 기수 구성원이 아닌 이메일인지 확인해 주세요.</Alert>}

      <Section title="공고">
        {editable ? (
          <ActionForm action={saveRecruitment} submitLabel="수정 저장">
            <RecruitmentFields terms={terms} value={r} />
          </ActionForm>
        ) : (
          <p className="text-sm text-muted">취소된 공고는 고칠 수 없습니다.</p>
        )}
      </Section>

      <div className="grid gap-6 lg:grid-cols-2">
        <Section
          title="모집 국"
          action={
            editable && (
              <div className="flex flex-wrap gap-2">
                <DialogButton label="불러오기" title="기수 부서 불러오기" icon="download">
                  <ActionForm action={importDepartments} submitLabel="불러오기">
                    <input type="hidden" name="recruitmentId" value={r.id} />
                    <SelectField
                      id="import-term"
                      label="기수"
                      name="termId"
                      required
                      options={(allTerms ?? []).map((t) => ({
                        value: t.id,
                        label: `${t.generation ? `제 ${t.generation}대 · ` : ""}${t.name}${t.status === "ACTIVE" ? " (지금)" : ""}`,
                      }))}
                      defaultValue={allTerms?.find((t) => t.status === "ACTIVE")?.id}
                      hint="그 기수의 부서 이름을 모집 국으로 가져옵니다. 이미 있는 이름은 건너뜁니다."
                    />
                  </ActionForm>
                </DialogButton>
                <DialogButton label="+ 국 추가" title="모집 국 추가">
                  <ActionForm action={saveDepartment} submitLabel="추가">
                    <DeptFields rid={r.id} nextOrder={Math.max(0, ...depts.map((d) => d.sort_order)) + 1} />
                  </ActionForm>
                </DialogButton>
              </div>
            )
          }
        >
          {depts.length === 0 ? (
            <p className="text-sm text-muted">모집 국을 하나 이상 넣어야 게시할 수 있습니다.</p>
          ) : (
            <SortableList
              disabled={!editable}
              onReorder={reorderDepartments}
              items={depts.map((d) => ({
                id: d.id,
                label: d.name,
                node: (
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-medium">{d.name}</p>
                      {d.description && <p className="truncate text-sm text-muted">{d.description}</p>}
                    </div>
                    {editable && (
                      <ManageMenu
                        title="모집 국 관리"
                        subtitle={d.name}
                        items={[
                          { key: "edit", label: "수정", content: <ActionForm action={saveDepartment} submitLabel="수정 저장"><DeptFields rid={r.id} d={d} /></ActionForm> },
                          { key: "delete", label: "삭제", danger: true, content: <ActionForm action={deleteDepartment} submitLabel="삭제"><input type="hidden" name="id" value={d.id} /><p className="text-sm">이 국을 지웁니다. 지망한 지원서가 있으면 지울 수 없습니다.</p></ActionForm> },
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
              <DialogButton label="+ 열람자 지정" title="열람자 지정">
                <ActionForm action={addViewer} submitLabel="지정">
                  <input type="hidden" name="recruitmentId" value={r.id} />
                  <p className="text-sm text-muted">지정한 사람은 이 공고의 모든 지원서를 보고 면접 기록을 남길 수 있습니다.</p>
                  <TextField id="viewer-email" label="학교 이메일" name="email" type="email" required hint="지금 기수 학생회 구성원만 지정할 수 있습니다." />
                </ActionForm>
              </DialogButton>
            )
          }
        >
          {!viewers || viewers.length === 0 ? (
            <p className="text-sm text-muted">회장단은 언제나 봅니다. 국장은 자기 국을 지망한 지원서만 봅니다.</p>
          ) : (
            <ul className="divide-y divide-zinc-200 dark:divide-zinc-800">
              {viewers.map((v) => (
                <li key={v.user_id} className="flex items-center justify-between gap-3 py-2 text-sm">
                  <span>
                    {v.profile?.display_name} <span className="text-muted">{v.profile?.email}</span>
                  </span>
                  {editable && (
                    <ActionForm action={removeViewer} submitLabel="빼기" variant="secondary" className="">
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
