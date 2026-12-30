import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/ui/action-form";
import { SelectField, TextField } from "@/components/ui/form-field";
import { QuestionFields } from "../../recruit/question-fields";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { DialogButton } from "@/components/ui/dialog-button";
import { EmptyState } from "@/components/ui/empty-state";
import Link from "next/link";
import {
  FOCUS_RING,
  LinkButton,
  SecondaryLinkButton,
} from "@/components/ui/link-button";
import { ManageMenu, type ManageItem } from "@/components/ui/manage-menu";
import { PageHeader } from "@/components/ui/page-header";
import { ViewSelect } from "@/components/ui/select-menu";
import { NameFilter } from "./name-filter";
import { FinishInterviewButton } from "./finish-interview";
import { requireRecruitmentAccess } from "../access";
import { formatDateTime } from "@/lib/dates";
import { PHASE_LABELS, PHASE_TONES, recruitmentPhase } from "@/lib/recruitment";
import { createClient } from "@/lib/supabase/server";
import { addApplication, reopenRecruitment, setEnded, setStatus } from "../actions";
import { RegisterPassedForm } from "./register-passed-form";
import { PageSuspense } from "@/components/ui/page-suspense";

export const metadata: Metadata = { title: "지원서" };

export default function Page(props: PageProps<"/recruitment/[id]">) {
  return (
    <div className="min-w-0 space-y-6">
      <PageSuspense fallback={<p role="status">불러오는 중…</p>}>
        <Content params={props.params} searchParams={props.searchParams} />
      </PageSuspense>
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
  const membership = await requireRecruitmentAccess(`/recruitment/${id}`);
  const isExecutive = membership.role === "EXECUTIVE";
  const supabase = await createClient();
  const { data: r } = await supabase
    .from("recruitments")
    .select(
      "id, title, status, starts_at, ends_at, results_published_at, ended_at, term:terms(name), recruitment_departments(id, name, sort_order), recruitment_questions(id, label, description, kind, required, max_length, options, sort_order)",
    )
    .eq("id", id)
    .maybeSingle();
  if (!r) notFound();
  // RLS: 회장단·열람자는 전부, 국장은 자기 국을 지망한 지원서만
  const { data: apps } = await supabase
    .from("recruitment_applications")
    .select(
      "id, name, student_no, status, submitted_at, recruitment_choices(priority, department_id), recruitment_results(result, department_id)",
    )
    .eq("recruitment_id", id)
    .order("submitted_at", { ascending: false });

  const phase = recruitmentPhase(r);
  // 합격자 등록 창: 국별 합격자와 이메일(모집 관리자 함수로 읽는다)
  const { data: passed } =
    isExecutive && phase === "RESULTS"
      ? await supabase.rpc("recruitment_passed_list", { p_id: r.id })
      : { data: null };
  const unregistered = (passed ?? []).filter((p) => !p.registered).length;
  const editable =
    isExecutive && phase !== "CANCELED" && phase !== "ENDED";
  const depts = [...r.recruitment_departments].sort(
    (a, b) => a.sort_order - b.sort_order,
  );
  const deptName = new Map(depts.map((d) => [d.id, d.name]));
  const shown = (apps ?? []).filter(
    (a) =>
      !filter ||
      a.recruitment_choices.some((c) => c.department_id === filter) ||
      a.recruitment_results[0]?.department_id === filter,
  );
  // 요약: 지원(취소 제외) 인원과 1지망 국별 인원
  const active = (apps ?? []).filter((a) => a.status === "SUBMITTED");
  const firstChoice = depts.map((d) => ({
    name: d.name,
    count: active.filter((a) =>
      a.recruitment_choices.some(
        (c) => c.priority === 1 && c.department_id === d.id,
      ),
    ).length,
  }));
  const listHref = (rid: string, dept: string) => {
    const p = new URLSearchParams(dept ? { dept } : {}).toString();
    return `/recruitment/${rid}${p ? `?${p}` : ""}`;
  };

  const statusForm = (
    action: string,
    label: string,
    confirmMessage?: string,
  ): ManageItem => ({
    key: action,
    label,
    danger: action === "cancel" || action === "unpublish_results",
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
          {action === "unpublish" &&
            "게시를 거두고 작성 중으로 되돌립니다. 학생에게 공고가 보이지 않습니다. 지원서가 있으면 되돌릴 수 없습니다."}
          {action === "unpublish_results" &&
            "결과 공개를 거두고 면접 중으로 되돌립니다. 지원자에게서 결과가 다시 숨겨지고, 결과와 면접 기록을 다시 고칠 수 있습니다. 이미 학생회에 등록한 합격자는 그대로 남습니다."}
        </p>
      </ActionForm>
    ),
  });
  const actions: ManageItem[] = editable
    ? [
        ...(phase === "DRAFT" ? [statusForm("publish", "게시")] : []),
        ...(phase === "OPEN" ? [statusForm("close", "지금 마감")] : []),
        // 한 단계씩 되돌리기
        ...(phase === "UPCOMING" || phase === "OPEN"
          ? [statusForm("unpublish", "작성 중으로 되돌리기")]
          : []),
        ...(phase === "CLOSED"
          ? [
              {
                key: "reopen",
                label: "접수 다시 열기",
                content: (
                  <ActionForm
                    action={reopenRecruitment}
                    submitLabel="접수 다시 열기"
                  >
                    <input type="hidden" name="id" value={r.id} />
                    <p className="text-sm">
                      마감을 거두고 새 마감 시각까지 다시 지원을 받습니다.
                    </p>
                    <TextField
                      id={`reopen-ends-${r.id}`}
                      label="새 마감 시각"
                      name="endsAt"
                      type="datetime-local"
                      required
                    />
                  </ActionForm>
                ),
              },
            ]
          : []),
        ...(phase === "RESULTS" || phase === "SCHEDULED"
          ? [
              statusForm(
                "unpublish_results",
                "결과 공개 되돌리기",
                "결과 공개를 되돌릴까요? 지원자에게서 결과가 다시 숨겨집니다.",
              ),
            ]
          : []),
        statusForm(
          "cancel",
          "모집 취소",
          "모집을 취소할까요? 되돌릴 수 없습니다.",
        ),
      ]
    : isExecutive && phase === "ENDED"
      ? [
          {
            key: "unend",
            label: "종료 되돌리기",
            content: (
              <ActionForm action={setEnded} submitLabel="종료 되돌리기">
                <input type="hidden" name="id" value={r.id} />
                <input type="hidden" name="ended" value="0" />
                <p className="text-sm">
                  결과 공개 상태로 되돌립니다. 학생 모집 목록에 공고가 다시
                  보이고, 합격자 등록과 설정을 다시 할 수 있습니다.
                </p>
              </ActionForm>
            ),
          },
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
            <Badge tone={PHASE_TONES[phase]}>
              {PHASE_LABELS[phase]}
              {phase === "SCHEDULED" &&
                ` ${formatDateTime(r.results_published_at)}`}
            </Badge>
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
                {["RESULTS", "SCHEDULED", "ENDED"].includes(phase)
                  ? "면접 기록"
                  : "면접 관리"}
              </LinkButton>
            )}
            {editable && (phase === "CLOSED" || phase === "SCHEDULED") && (
              <FinishInterviewButton
                id={r.id}
                scheduledAt={
                  phase === "SCHEDULED" ? r.results_published_at : null
                }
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
                kind="drawer"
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
                  <div className="grid gap-2 sm:grid-cols-2">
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
            {isExecutive && phase === "RESULTS" && (
              <DialogButton
                label="모집 종료"
                title="모집을 종료할까요?"
                kind="confirm"
                icon="check"
              >
                {unregistered > 0 && (
                  <Alert tone="warning">
                    아직 학생회에 등록하지 않은 합격자가 {unregistered}명
                    있습니다. 종료하면 등록할 수 없으니 먼저 등록해 주세요.
                  </Alert>
                )}
                <p className="text-sm">
                  학생 모집 목록에서 공고가 사라지고, 지원했던 사람만 자기
                  결과를 계속 볼 수 있습니다. 지원서와 면접 기록은 읽기만 할 수
                  있습니다. 진행 메뉴에서 되돌릴 수 있습니다.
                </p>
                <ActionForm action={setEnded} submitLabel="모집 종료">
                  <input type="hidden" name="id" value={r.id} />
                  <input type="hidden" name="ended" value="1" />
                </ActionForm>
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
      <div className="flex flex-wrap items-center gap-2">
        <SecondaryLinkButton href="/recruitment" icon="arrow-left">
          모집 목록
        </SecondaryLinkButton>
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
        <NameFilter target="applicants" />
      </div>
      {apps && apps.length > 0 && (
        <p className="text-sm text-muted">
          <span className="font-semibold text-foreground">
            지원 {active.length}명
          </span>
          {apps.length > active.length &&
            ` (취소 ${apps.length - active.length}명)`}
          {firstChoice.length > 0 && " · 1지망 "}
          {firstChoice.map((d) => `${d.name} ${d.count}`).join(" · ")}
        </p>
      )}

      {shown.length === 0 ? (
        <EmptyState
          title={filter ? "조건에 맞는 지원서가 없습니다" : "지원서가 없습니다"}
          description={
            isExecutive
              ? "접수가 시작되면 지원서가 여기에 쌓입니다."
              : "볼 수 있는 지원서가 없습니다."
          }
        />
      ) : (
        <div id="applicants">
          {/* 폰: 카드 목록(이름·1지망·결과) */}
          <ul className="space-y-2 sm:hidden">
            {shown.map((a) => {
              const first = deptName.get(
                a.recruitment_choices.find((c) => c.priority === 1)
                  ?.department_id ?? "",
              );
              const res = a.recruitment_results[0];
              return (
                <li key={a.id} data-applicant={a.name}>
                  <Link
                    href={`/recruitment/${r.id}/applications/${a.id}`}
                    className={`flex items-center justify-between gap-2 rounded-xl border border-zinc-200 bg-surface p-4 dark:border-zinc-800 ${FOCUS_RING}`}
                  >
                    <span className="min-w-0">
                      <span className="block font-medium">
                        {a.name}
                        {a.status === "WITHDRAWN" && (
                          <span className="ml-2">
                            <Badge>지원 취소</Badge>
                          </span>
                        )}
                      </span>
                      <span className="block text-xs text-muted">
                        1지망 {first ?? "-"} · {a.student_no}
                      </span>
                    </span>
                    {!res ? (
                      <span className="shrink-0 text-xs text-muted">미정</span>
                    ) : res.result === "PASSED" ? (
                      <Badge tone="success">
                        {deptName.get(res.department_id ?? "")} 합격
                      </Badge>
                    ) : (
                      <Badge>불합격</Badge>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
          <div
            role="region"
            aria-label={`지원서 ${shown.length}건`}
            tabIndex={0}
            className="hidden max-w-full overflow-x-auto rounded-xl border border-zinc-200 sm:block dark:border-zinc-800"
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
                      className="whitespace-nowrap border-b border-zinc-200 px-4 py-4 font-medium dark:border-zinc-800"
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
                      data-applicant={a.name}
                      className="border-b border-zinc-200 last:border-b-0 hover:bg-zinc-50 dark:border-zinc-800 dark:hover:bg-zinc-900"
                    >
                      <th
                        scope="row"
                        className="whitespace-nowrap px-4 py-4 font-medium"
                      >
                        {a.name}
                        {a.status === "WITHDRAWN" && (
                          <span className="ml-2">
                            <Badge>지원 취소</Badge>
                          </span>
                        )}
                      </th>
                      <td className="whitespace-nowrap px-4 py-4 tabular-nums">
                        {a.student_no}
                      </td>
                      <td className="whitespace-nowrap px-4 py-4">{pick(1)}</td>
                      <td className="whitespace-nowrap px-4 py-4">{pick(2)}</td>
                      <td className="whitespace-nowrap px-4 py-4">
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
                      <td className="whitespace-nowrap px-4 py-4 tabular-nums">
                        {formatDateTime(a.submitted_at)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2">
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
        </div>
      )}
    </>
  );
}
