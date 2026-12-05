import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ActionForm } from "@/components/ui/action-form";
import { SelectField, TextField } from "@/components/ui/form-field";
import { QuestionFields } from "../../recruit/question-fields";
import { Badge } from "@/components/ui/badge";
import { DialogButton } from "@/components/ui/dialog-button";
import { EmptyState } from "@/components/ui/empty-state";
import { LinkButton, SecondaryLinkButton } from "@/components/ui/link-button";
import { ManageMenu, type ManageItem } from "@/components/ui/manage-menu";
import { PageHeader } from "@/components/ui/page-header";
import { ViewSelect } from "@/components/ui/select-menu";
import { FinishInterviewButton } from "./finish-interview";
import { requireRecruitmentAccess } from "../access";
import { formatDateTime } from "@/lib/dates";
import { PHASE_LABELS, PHASE_TONES, recruitmentPhase } from "@/lib/recruitment";
import { createClient } from "@/lib/supabase/server";
import { addApplication, setStatus } from "../actions";
import { RegisterPassedForm } from "./register-passed-form";

export const metadata: Metadata = { title: "지원서" };

export default function Page(props: PageProps<"/recruitment/[id]">) {
  return (
    <div className="min-w-0 space-y-6">
      <Suspense fallback={<p role="status">불러오는 중…</p>}>
        <Content params={props.params} searchParams={props.searchParams} />
      </Suspense>
    </div>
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
  const sp = await searchParams;
  const filter = typeof sp.dept === "string" ? sp.dept : "";
  const q = typeof sp.q === "string" ? sp.q.trim() : "";
  const membership = await requireRecruitmentAccess(`/recruitment/${id}`);
  const isExecutive = membership.role === "EXECUTIVE";
  const supabase = await createClient();
  const { data: r } = await supabase
    .from("recruitments")
    .select(
      "id, title, status, starts_at, ends_at, results_published_at, term:terms(name), recruitment_departments(id, name, sort_order), recruitment_questions(id, label, description, kind, required, max_length, options, sort_order)",
    )
    .eq("id", id)
    .maybeSingle();
  if (!r) notFound();
  const [{ data: apps }, { data: others }] = await Promise.all([
    // RLS: 회장단·열람자는 전부, 국장은 자기 국을 지망한 지원서만
    supabase
      .from("recruitment_applications")
      .select(
        "id, name, student_no, status, submitted_at, recruitment_choices(priority, department_id), recruitment_results(result, department_id)",
      )
      .eq("recruitment_id", id)
      .order("submitted_at", { ascending: false }),
    supabase
      .from("recruitments")
      .select("id, title")
      .order("created_at", { ascending: false }),
  ]);

  const phase = recruitmentPhase(r);
  // 합격자 등록 창: 국별 합격자와 이메일(모집 관리자 함수로 읽는다)
  const { data: passed } =
    isExecutive && phase === "RESULTS"
      ? await supabase.rpc("recruitment_passed_list", { p_id: r.id })
      : { data: null };
  const editable = isExecutive && phase !== "CANCELED";
  const depts = [...r.recruitment_departments].sort(
    (a, b) => a.sort_order - b.sort_order,
  );
  const deptName = new Map(depts.map((d) => [d.id, d.name]));
  const shown = (apps ?? []).filter(
    (a) =>
      (!filter ||
        a.recruitment_choices.some((c) => c.department_id === filter) ||
        a.recruitment_results[0]?.department_id === filter) &&
      (!q || a.name.includes(q)),
  );
  const listHref = (rid: string, dept: string) => {
    const p = new URLSearchParams({
      ...(dept ? { dept } : {}),
      ...(q ? { q } : {}),
    }).toString();
    return `/recruitment/${rid}${p ? `?${p}` : ""}`;
  };

  const statusForm = (
    action: string,
    label: string,
    confirmMessage?: string,
  ): ManageItem => ({
    key: action,
    label,
    danger: action === "cancel",
    content: (
      <ActionForm
        action={setStatus}
        submitLabel={label}
        confirmMessage={confirmMessage}
      >
        <input type="hidden" name="id" value={r.id} />
        <input type="hidden" name="action" value={action} />
        <p className="text-sm">
          {action === "publish" &&
            "공고를 게시합니다. 접수 시작 시각부터 학생들이 지원할 수 있습니다."}
          {action === "close" && "마감 시각을 지금으로 당겨 접수를 끝냅니다."}
          {action === "cancel" &&
            "모집을 취소합니다. 지원서는 남지만 더 고칠 수 없고, 되돌릴 수 없습니다."}
        </p>
      </ActionForm>
    ),
  });
  const actions: ManageItem[] = editable
    ? [
        ...(phase === "DRAFT" ? [statusForm("publish", "게시")] : []),
        ...(phase === "OPEN" ? [statusForm("close", "지금 마감")] : []),
        statusForm(
          "cancel",
          "모집 취소",
          "모집을 취소할까요? 되돌릴 수 없습니다.",
        ),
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
            {isExecutive && (
              <SecondaryLinkButton
                href={`/recruitment/${r.id}/questions`}
                icon="doc"
              >
                지원서 질문
              </SecondaryLinkButton>
            )}
            {isExecutive && (
              <SecondaryLinkButton
                href={`/recruitment/${r.id}/settings`}
                icon="settings"
              >
                설정
              </SecondaryLinkButton>
            )}
            {phase !== "DRAFT" && (
              <LinkButton href={`/recruitment/${r.id}/interview`} icon="user">
                {phase === "RESULTS" ? "면접 기록" : "면접 관리"}
              </LinkButton>
            )}
            {editable && phase === "CLOSED" && (
              <FinishInterviewButton
                id={r.id}
                undecided={
                  (apps ?? []).filter(
                    (a) =>
                      a.status === "SUBMITTED" && !a.recruitment_results[0],
                  ).length
                }
              />
            )}
            {editable && !r.results_published_at && depts.length > 0 && (
              <DialogButton
                label="지원서 추가"
                title="지원서 추가"
                icon="plus"
                placement="side"
                variant="secondary"
              >
                <ActionForm action={addApplication} submitLabel="지원서 추가">
                  <input type="hidden" name="id" value={r.id} />
                  <p className="text-sm text-muted">
                    접수를 놓친 사람의 지원서를 직접 넣습니다. 아직 사이트에
                    로그인한 적 없는 사람도 학교 이메일로 넣어 두면, 그 사람이
                    처음 로그인할 때 지원서가 계정에 이어집니다. 합격하면 이
                    이메일로 학생회에 등록됩니다.
                  </p>
                  <TextField
                    id="add-app-email"
                    label="학교 이메일"
                    name="email"
                    type="email"
                    required
                    placeholder="아이디@hanyang.ac.kr"
                  />
                  <div className="grid gap-3 sm:grid-cols-2">
                    <TextField
                      id="add-app-name"
                      label="이름"
                      name="name"
                      required
                      maxLength={30}
                    />
                    <TextField
                      id="add-app-student"
                      label="학번"
                      name="studentNo"
                      required
                      inputMode="numeric"
                      maxLength={12}
                    />
                    <TextField
                      id="add-app-phone"
                      label="전화번호"
                      name="phone"
                      type="tel"
                      inputMode="tel"
                      required
                      placeholder="010-0000-0000"
                    />
                    <SelectField
                      id="add-app-choice1"
                      label="1지망"
                      name="choice1"
                      required
                      placeholder="고르세요"
                      options={depts.map((d) => ({
                        value: d.id,
                        label: d.name,
                      }))}
                    />
                    <SelectField
                      id="add-app-choice2"
                      label="2지망"
                      name="choice2"
                      placeholder="없음"
                      options={depts.map((d) => ({
                        value: d.id,
                        label: d.name,
                      }))}
                    />
                  </div>
                  {r.recruitment_questions.length > 0 && (
                    <>
                      <p className="pt-2 font-semibold">지원서 질문</p>
                      <p className="text-sm text-muted">
                        받은 답이 있으면 적어 주세요. 비워 둔 답은 면접에서 채울
                        수 있습니다.
                      </p>
                      <QuestionFields
                        questions={[...r.recruitment_questions].sort(
                          (a, b) => a.sort_order - b.sort_order,
                        )}
                        enforceRequired={false}
                        idPrefix="add-app-"
                      />
                    </>
                  )}
                </ActionForm>
              </DialogButton>
            )}
            {isExecutive && phase === "RESULTS" && (
              <DialogButton
                label="합격자 학생회 등록"
                title="합격자 학생회 등록"
                icon="user"
              >
                <RegisterPassedForm
                  recruitmentId={r.id}
                  termName={r.term?.name ?? ""}
                  groups={depts.map((d) => ({
                    name: d.name,
                    people: (passed ?? [])
                      .filter((p) => p.department_id === d.id)
                      .map((p) => ({
                        id: p.application_id,
                        name: p.name,
                        studentNo: p.student_no,
                        email: p.email,
                        registered: p.registered,
                      })),
                  }))}
                />
              </DialogButton>
            )}
            {actions.length > 0 && (
              <ManageMenu
                title="공고 관리"
                subtitle={r.title}
                label="진행"
                items={actions}
              />
            )}
          </>
        }
      />
      <SecondaryLinkButton href="/recruitment" icon="arrow-left">
        모집 목록
      </SecondaryLinkButton>

      <div className="flex flex-wrap items-center gap-3">
        <ViewSelect
          label="모집"
          icon="filter"
          value={r.id}
          options={(others ?? []).map((o) => ({
            value: o.id,
            label: o.title,
            href: `/recruitment/${o.id}`,
          }))}
        />
        <ViewSelect
          label="부서"
          icon="filter"
          value={filter}
          options={[
            { value: "", label: "전체 부서", href: listHref(r.id, "") },
            ...depts.map((d) => ({
              value: d.id,
              label: d.name,
              href: listHref(r.id, d.id),
            })),
          ]}
        />
        <form method="get" className="flex min-w-0 flex-1 gap-2" role="search">
          {filter && <input type="hidden" name="dept" value={filter} />}
          <label htmlFor="q" className="sr-only">
            이름 검색
          </label>
          <input
            id="q"
            name="q"
            defaultValue={q}
            placeholder="지원자 이름 검색"
            className="min-h-11 min-w-0 flex-1 rounded-lg border border-zinc-300 bg-surface px-3 text-sm dark:border-zinc-700"
          />
          <button
            type="submit"
            className="text-action text-action-primary min-h-11 px-4 text-sm font-semibold"
          >
            검색
          </button>
        </form>
      </div>

      {shown.length === 0 ? (
        <EmptyState
          title={
            q || filter ? "조건에 맞는 지원서가 없습니다" : "지원서가 없습니다"
          }
          description={
            isExecutive
              ? "접수가 시작되면 지원서가 여기에 쌓입니다."
              : "볼 수 있는 지원서가 없습니다."
          }
        />
      ) : (
        <div
          role="region"
          aria-label={`지원서 ${shown.length}건`}
          tabIndex={0}
          className="max-w-full overflow-x-auto rounded-xl border border-zinc-200 dark:border-zinc-800"
        >
          <table className="w-full text-center text-sm">
            <thead className="text-xs text-muted">
              <tr>
                {[
                  "이름",
                  "학번",
                  "1지망 부서",
                  "2지망 부서",
                  "결과",
                  "제출 시각",
                  "지원서",
                ].map((h) => (
                  <th
                    key={h}
                    scope="col"
                    className="whitespace-nowrap border-b border-zinc-200 px-3 py-4 font-medium dark:border-zinc-800"
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {shown.map((a) => {
                const pick = (n: number) =>
                  deptName.get(
                    a.recruitment_choices.find((c) => c.priority === n)
                      ?.department_id ?? "",
                  ) ?? "-";
                const res = a.recruitment_results[0];
                return (
                  <tr
                    key={a.id}
                    className="border-b border-zinc-200 last:border-b-0 hover:bg-zinc-50 dark:border-zinc-800 dark:hover:bg-zinc-900"
                  >
                    <th
                      scope="row"
                      className="whitespace-nowrap px-3 py-4 font-medium"
                    >
                      {a.name}
                      {a.status === "WITHDRAWN" && (
                        <span className="ml-2">
                          <Badge>지원 취소</Badge>
                        </span>
                      )}
                    </th>
                    <td className="whitespace-nowrap px-3 py-4 tabular-nums">
                      {a.student_no}
                    </td>
                    <td className="whitespace-nowrap px-3 py-4">{pick(1)}</td>
                    <td className="whitespace-nowrap px-3 py-4">{pick(2)}</td>
                    <td className="whitespace-nowrap px-3 py-4">
                      {!res ? (
                        <span className="text-muted">미정</span>
                      ) : res.result === "PASSED" ? (
                        <Badge tone="success">
                          {deptName.get(res.department_id ?? "")} 합격
                        </Badge>
                      ) : (
                        <Badge>불합격</Badge>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-3 py-4 tabular-nums">
                      {formatDateTime(a.submitted_at)}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2">
                      <SecondaryLinkButton
                        href={`/recruitment/${r.id}/applications/${a.id}`}
                        aria-label={`${a.name} 지원서 보기`}
                      >
                        지원서 보기
                      </SecondaryLinkButton>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
