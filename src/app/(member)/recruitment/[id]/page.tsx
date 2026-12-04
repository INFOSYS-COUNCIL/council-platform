import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ActionForm } from "@/components/ui/action-form";
import { Badge } from "@/components/ui/badge";
import { Section } from "@/components/ui/detail";
import { DialogButton } from "@/components/ui/dialog-button";
import { EmptyState } from "@/components/ui/empty-state";
import { LinkButton } from "@/components/ui/link-button";
import { SelectField, TextareaField, TextField } from "@/components/ui/form-field";
import { ManageMenu, type ManageItem } from "@/components/ui/manage-menu";
import { PageHeader } from "@/components/ui/page-header";
import { ViewSelect } from "@/components/ui/select-menu";
import { requireMember } from "@/lib/auth/session";
import { formatDateTime } from "@/lib/dates";
import { PHASE_LABELS, PHASE_TONES, recruitmentPhase } from "@/lib/recruitment";
import { createClient } from "@/lib/supabase/server";
import {
  addViewer,
  deleteDepartment,
  importDepartments,
  importQuestions,
  publishResults,
  registerPassed,
  removeViewer,
  saveDepartment,
  saveRecruitment,
  setStatus,
} from "../actions";
import { RecruitmentFields } from "../recruitment-fields";
import { termOptions } from "../terms";
import { QuestionCards } from "./question-cards";

export const metadata: Metadata = { title: "학생회 모집" };

export default function Page(props: PageProps<"/recruitment/[id]">) {
  return (
    <div className="min-w-0 space-y-6">
      <Suspense fallback={<p role="status">불러오는 중…</p>}>
        <Content params={props.params} searchParams={props.searchParams} />
      </Suspense>
    </div>
  );
}

type Dept = { id: string; name: string; description: string; sort_order: number };
function DeptFields({ rid, d }: { rid: string; d?: Dept }) {
  return (
    <>
      <input type="hidden" name="recruitmentId" value={rid} />
      {d && <input type="hidden" name="id" value={d.id} />}
      <TextField id={`dn-${d?.id ?? "new"}`} label="국 이름" name="name" required maxLength={30} defaultValue={d?.name} hint="대상 기수의 부서 이름과 같게 적어야 합격자를 그 부서로 등록합니다." />
      <TextareaField id={`dd-${d?.id ?? "new"}`} label="소개" name="description" rows={3} maxLength={500} defaultValue={d?.description} />
      <TextField id={`ds-${d?.id ?? "new"}`} label="순서" name="sortOrder" type="number" defaultValue={d?.sort_order ?? 0} />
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
  const filter = (await searchParams).dept;
  const membership = await requireMember(`/recruitment/${id}`);
  const isExecutive = membership.role === "EXECUTIVE";
  const supabase = await createClient();
  const { data: r } = await supabase
    .from("recruitments")
    .select(
      "id, term_id, title, description, status, starts_at, ends_at, results_published_at, term:terms(name), recruitment_departments(id, name, description, sort_order), recruitment_questions(id, label, description, kind, required, max_length, options, sort_order)",
    )
    .eq("id", id)
    .maybeSingle();
  if (!r) notFound();
  const [{ data: apps }, { data: viewers }, terms, { data: allTerms }, { data: sources }] = await Promise.all([
    // RLS: 회장단·열람자는 전부, 국장은 자기 국을 지망한 지원서만
    supabase
      .from("recruitment_applications")
      .select("id, name, student_no, status, submitted_at, recruitment_choices(priority, department_id), recruitment_results(result, department_id)")
      .eq("recruitment_id", id)
      .order("submitted_at"),
    isExecutive
      ? supabase
          .from("recruitment_viewers")
          .select("user_id, profile:profiles!recruitment_viewers_user_id_fkey(display_name, email)")
          .eq("recruitment_id", id)
      : Promise.resolve({ data: [] }),
    isExecutive ? termOptions(supabase) : Promise.resolve([]),
    // 불러오기 재료: 부서가 있는 기수, 질문이 있는 다른 공고
    isExecutive
      ? supabase.from("terms").select("id, name, status, generation").neq("status", "DRAFT").order("generation", { ascending: false, nullsFirst: false })
      : Promise.resolve({ data: [] }),
    isExecutive
      ? supabase.from("recruitments").select("id, title, recruitment_questions(count)").neq("id", id).order("created_at", { ascending: false })
      : Promise.resolve({ data: [] }),
  ]);

  const phase = recruitmentPhase(r);
  const editable = isExecutive && phase !== "CANCELED";
  const depts = [...r.recruitment_departments].sort((a, b) => a.sort_order - b.sort_order);
  const questions = [...r.recruitment_questions].sort((a, b) => a.sort_order - b.sort_order);
  const deptName = new Map(depts.map((d) => [d.id, d.name]));
  const sourcesWithQuestions = (sources ?? []).filter((x) => (x.recruitment_questions[0]?.count ?? 0) > 0);
  const shown = (apps ?? []).filter(
    (a) => !filter || a.recruitment_choices.some((c) => c.department_id === filter) || a.recruitment_results[0]?.department_id === filter,
  );

  const statusForm = (action: string, label: string, confirmMessage?: string): ManageItem => ({
    key: action,
    label,
    danger: action === "cancel",
    content: (
      <ActionForm action={setStatus} submitLabel={label} confirmMessage={confirmMessage}>
        <input type="hidden" name="id" value={r.id} />
        <input type="hidden" name="action" value={action} />
        <p className="text-sm">
          {action === "publish" && "공고를 게시합니다. 접수 시작 시각부터 학생들이 지원할 수 있습니다."}
          {action === "close" && "마감 시각을 지금으로 당겨 접수를 끝냅니다."}
          {action === "cancel" && "모집을 취소합니다. 지원서는 남지만 더 고칠 수 없고, 되돌릴 수 없습니다."}
        </p>
      </ActionForm>
    ),
  });
  const actions: ManageItem[] = editable
    ? [
        {
          key: "edit",
          label: "공고 수정",
          wide: true,
          content: (
            <ActionForm action={saveRecruitment} submitLabel="수정 저장">
              <RecruitmentFields terms={terms} value={r} />
            </ActionForm>
          ),
        },
        ...(phase === "DRAFT" ? [statusForm("publish", "게시")] : []),
        ...(phase === "OPEN" ? [statusForm("close", "지금 마감")] : []),
        ...(phase === "CLOSED"
          ? [
              {
                key: "results",
                label: "결과 공개",
                content: (
                  <ActionForm action={publishResults} submitLabel="결과 공개" confirmMessage="결과를 공개할까요? 지원자가 바로 자기 결과를 봅니다.">
                    <input type="hidden" name="id" value={r.id} />
                    <p className="text-sm">결과를 정하지 않은 지원자는 &quot;결과 미정&quot;으로 보입니다. 공개 뒤에도 결과를 고칠 수 있습니다.</p>
                  </ActionForm>
                ),
              },
            ]
          : []),
        ...(phase === "RESULTS"
          ? [
              {
                key: "register",
                label: "합격자 명단 등록",
                content: (
                  <ActionForm action={registerPassed} submitLabel="명단에 등록">
                    <input type="hidden" name="id" value={r.id} />
                    <p className="text-sm">
                      합격자를 {r.term?.name}의 가입 승인 명단에 국원으로 넣습니다. 합격한 국과 같은 이름의 부서로 들어가며,
                      이미 명단에 있는 사람은 건너뜁니다. 합격자가 로그인하면 학생회 구성원이 됩니다.
                    </p>
                  </ActionForm>
                ),
              },
            ]
          : []),
        statusForm("cancel", "모집 취소", "모집을 취소할까요? 되돌릴 수 없습니다."),
      ]
    : [];

  return (
    <>
      <PageHeader
        icon="user"
        title={r.title}
        description={`${r.term?.name} · ${formatDateTime(r.starts_at)} ~ ${formatDateTime(r.ends_at)}`}
        actions={
          <>
            <Badge tone={PHASE_TONES[phase]}>{PHASE_LABELS[phase]}</Badge>
            {phase !== "DRAFT" && <LinkButton href={`/recruitment/${r.id}/interview`}>면접 관리</LinkButton>}
            {actions.length > 0 && <ManageMenu title="공고 관리" subtitle={r.title} label="관리" items={actions} />}
          </>
        }
      />
      <p>
        <Link href="/recruitment" className="text-sm text-muted underline">
          ← 모집 목록
        </Link>
      </p>

      {isExecutive && (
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
                        hint="그 기수의 부서 이름을 모집 국으로 가져옵니다. 이미 있는 이름은 건너뛰고, 소개는 따로 적습니다."
                      />
                    </ActionForm>
                  </DialogButton>
                  <DialogButton label="+ 국 추가" title="모집 국 추가">
                    <ActionForm action={saveDepartment} submitLabel="추가">
                      <DeptFields rid={r.id} />
                    </ActionForm>
                  </DialogButton>
                </div>
              )
            }
          >
            {depts.length === 0 ? (
              <p className="text-sm text-muted">모집 국을 하나 이상 넣어야 게시할 수 있습니다.</p>
            ) : (
              <ul className="divide-y divide-zinc-200 dark:divide-zinc-800">
                {depts.map((d) => (
                  <li key={d.id} className="flex items-center justify-between gap-3 py-2">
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
                  </li>
                ))}
              </ul>
            )}
          </Section>

          <Section
            title="열람자"
            action={
              editable && (
                <DialogButton label="+ 열람자 지정" title="열람자 지정">
                  <ActionForm action={addViewer} submitLabel="지정">
                    <input type="hidden" name="recruitmentId" value={r.id} />
                    <p className="text-sm text-muted">지정한 사람은 이 공고의 모든 지원서를 보고 메모를 남길 수 있습니다(면접관 등).</p>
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
      )}

      {isExecutive && (
        <Section
          title="지원서 질문"
          action={
            editable && (
              <DialogButton label="불러오기" title="지난 공고 질문 불러오기" icon="download">
                {sourcesWithQuestions.length === 0 ? (
                  <p className="text-sm text-muted">질문이 있는 다른 공고가 없습니다.</p>
                ) : (
                  <ActionForm action={importQuestions} submitLabel="불러오기">
                    <input type="hidden" name="recruitmentId" value={r.id} />
                    <SelectField
                      id="import-source"
                      label="공고"
                      name="sourceId"
                      required
                      options={sourcesWithQuestions.map((x) => ({ value: x.id, label: `${x.title} (질문 ${x.recruitment_questions[0]?.count}개)` }))}
                      hint="그 공고의 질문을 뒤에 덧붙입니다. 같은 질문은 건너뜁니다."
                    />
                  </ActionForm>
                )}
              </DialogButton>
            )
          }
        >
          <div className="max-w-3xl">
            <QuestionCards rid={r.id} questions={questions} editable={editable} />
          </div>
        </Section>
      )}

      <Section
        title={`지원자 ${shown.length}명`}
        action={
          <ViewSelect
            label="국"
            icon="filter"
            value={typeof filter === "string" ? filter : ""}
            options={[{ value: "", label: "모든 국", href: `/recruitment/${r.id}` }, ...depts.map((d) => ({ value: d.id, label: d.name, href: `/recruitment/${r.id}?dept=${d.id}` }))]}
          />
        }
      >
        {shown.length === 0 ? (
          <EmptyState title="지원서가 없습니다" description={isExecutive ? "접수가 시작되면 지원서가 여기에 쌓입니다." : "볼 수 있는 지원서가 없습니다."} />
        ) : (
          <div role="region" aria-label="지원자 표" tabIndex={0} className="max-w-full overflow-x-auto rounded-xl border border-zinc-200 dark:border-zinc-800">
            <table className="w-full text-left text-sm">
              <thead>
                <tr>
                  {["이름", "학번", "1지망", "2지망", "결과", "제출"].map((h) => (
                    <th key={h} scope="col" className="whitespace-nowrap border-b border-zinc-200 px-3 py-2 dark:border-zinc-800">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {shown.map((a) => {
                  const pick = (n: number) => deptName.get(a.recruitment_choices.find((c) => c.priority === n)?.department_id ?? "") ?? "—";
                  const res = a.recruitment_results[0];
                  return (
                    <tr key={a.id} className="border-b border-zinc-200 last:border-b-0 dark:border-zinc-800">
                      <th scope="row" className="whitespace-nowrap px-3 py-2 font-medium">
                        <Link href={`/recruitment/${r.id}/applications/${a.id}`} className="underline">
                          {a.name}
                        </Link>
                        {a.status === "WITHDRAWN" && <span className="ml-2"><Badge>지원 취소</Badge></span>}
                      </th>
                      <td className="whitespace-nowrap px-3 py-2 tabular-nums">{a.student_no}</td>
                      <td className="whitespace-nowrap px-3 py-2">{pick(1)}</td>
                      <td className="whitespace-nowrap px-3 py-2">{pick(2)}</td>
                      <td className="whitespace-nowrap px-3 py-2">
                        {!res ? "미정" : res.result === "PASSED" ? <Badge tone="success">{deptName.get(res.department_id ?? "")} 합격</Badge> : <Badge>불합격</Badge>}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2 text-muted">{formatDateTime(a.submitted_at)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Section>
    </>
  );
}
