import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { type ReactNode } from "react";
import { ActionForm } from "@/components/ui/action-form";
import { Badge } from "@/components/ui/badge";
import { DateTimePicker } from "@/components/ui/date-time-picker";
import { DialogButton } from "@/components/ui/dialog-button";
import { EmptyState } from "@/components/ui/empty-state";
import { SelectField } from "@/components/ui/form-field";
import { Icon } from "@/components/ui/icon";
import { SecondaryLinkButton } from "@/components/ui/link-button";
import { PageHeader } from "@/components/ui/page-header";
import { ViewSelect } from "@/components/ui/select-menu";
import { getCurrentUserId } from "@/lib/auth/session";
import { requireRecruitmentAccess } from "../../access";
import { formatDateTime, isoToSeoulLocal } from "@/lib/dates";
import {
  interviewStage,
  PHASE_LABELS,
  PHASE_TONES,
  recruitmentPhase,
} from "@/lib/recruitment";
import { createClient } from "@/lib/supabase/server";
import { importInterviewQuestions, saveInterview } from "../../actions";
import { FinishInterviewButton } from "../finish-interview";
import { InterviewBoard } from "./interview-board";
import { NoteField } from "./note-field";
import { QuestionList } from "./question-list";
import { StageButtons } from "./stage-buttons";
import { PageSuspense } from "@/components/ui/page-suspense";

export const metadata: Metadata = { title: "면접" };

export default function Page(props: PageProps<"/recruitment/[id]/interview">) {
  return (
    <div className="min-w-0 space-y-6">
      <PageSuspense fallback={<p role="status">불러오는 중…</p>}>
        <Content params={props.params} searchParams={props.searchParams} />
      </PageSuspense>
    </div>
  );
}

type Question = {
  id: string;
  label: string;
  department_id: string | null;
  application_id: string | null;
  sort_order: number;
};

const byOrder = (a: Question, b: Question) => a.sort_order - b.sort_order;

async function Content({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const one = (k: string) =>
    typeof sp[k] === "string" ? (sp[k] as string) : "";
  const filter = one("dept");
  const openId = one("app");
  const tab = one("tab") === "compare" ? "compare" : "mine";
  const membership = await requireRecruitmentAccess(
    `/recruitment/${id}/interview`,
  );
  const isExecutive = membership.role === "EXECUTIVE";
  const me = await getCurrentUserId();
  const supabase = await createClient();

  const { data: r } = await supabase
    .from("recruitments")
    .select(
      "id, title, status, starts_at, ends_at, results_published_at, ended_at, recruitment_departments(id, name, sort_order)",
    )
    .eq("id", id)
    .maybeSingle();
  if (!r) notFound();
  // RLS: 면접 질문은 면접관만(기타 질문은 그 지원서를 보는 사람만), 지원서·기록은 볼 수 있는 지원서만
  const [
    { data: questions },
    { data: apps },
    { data: notes },
    { data: sources },
  ] = await Promise.all([
    supabase
      .from("recruitment_interview_questions")
      .select("id, label, department_id, application_id, sort_order")
      .eq("recruitment_id", id),
    supabase
      .from("recruitment_applications")
      .select(
        "id, name, student_no, phone, status, recruitment_choices(priority, department_id), recruitment_results(result, department_id), recruitment_interviews(scheduled_at, done_at)",
      )
      .eq("recruitment_id", id)
      .eq("status", "SUBMITTED")
      .order("submitted_at"),
    supabase
      .from("recruitment_interview_notes")
      .select(
        "application_id, question_id, interviewer_id, body, updated_at, interviewer:profiles(display_name)",
      )
      .eq("recruitment_id", id),
    isExecutive
      ? supabase
          .from("recruitments")
          .select("id, title, recruitment_interview_questions(count)")
          .neq("id", id)
          .order("created_at", { ascending: false })
      : Promise.resolve({ data: [] }),
  ]);

  const phase = recruitmentPhase(r);
  // 결과를 발표하면 면접 기록은 읽기만 한다(DB도 막는다)
  // 면접을 끝내면(결과 공개 예정 포함) 기록은 읽기만 한다
  const readOnly = ["RESULTS", "SCHEDULED", "ENDED"].includes(phase);
  const editable = isExecutive && phase !== "CANCELED" && !readOnly;
  const canDecide = editable && r.status === "PUBLISHED";
  const depts = [...r.recruitment_departments].sort(
    (a, b) => a.sort_order - b.sort_order,
  );
  const deptName = new Map(depts.map((d) => [d.id, d.name]));
  const qs: Question[] = questions ?? [];
  const shared = qs.filter((q) => !q.application_id);
  const allNotes = notes ?? [];
  const base = `/recruitment/${r.id}/interview`;
  const href = (extra: Record<string, string>) => {
    const q = new URLSearchParams({
      ...(filter ? { dept: filter } : {}),
      ...extra,
    }).toString();
    return q ? `${base}?${q}` : base;
  };

  const cards = (apps ?? [])
    .filter(
      (a) =>
        !filter ||
        a.recruitment_choices.some((c) => c.department_id === filter) ||
        a.recruitment_results[0]?.department_id === filter,
    )
    .map((a) => {
      const iv = a.recruitment_interviews[0];
      const res = a.recruitment_results[0];
      const choices = [...a.recruitment_choices]
        .sort((x, y) => x.priority - y.priority)
        .map((c) => c.department_id);
      return {
        ...a,
        iv,
        res,
        choices,
        stage: interviewStage(res?.result, iv?.done_at),
        noteCount: allNotes.filter((n) => n.application_id === a.id).length,
      };
    });
  const open = cards.find((c) => c.id === openId);
  const [{ data: answers }, { data: formQuestions }] = open
    ? await Promise.all([
        supabase
          .from("recruitment_answers")
          .select("question_id, question_label, answer")
          .eq("application_id", open.id),
        supabase
          .from("recruitment_questions")
          .select("id, sort_order")
          .eq("recruitment_id", id),
      ])
    : [{ data: [] }, { data: [] }];
  const formOrder = new Map(
    (formQuestions ?? []).map((q) => [q.id, q.sort_order]),
  );
  const openAnswers = [...(answers ?? [])].sort(
    (x, y) =>
      (formOrder.get(x.question_id) ?? 0) - (formOrder.get(y.question_id) ?? 0),
  );
  const importable = (sources ?? []).filter(
    (x) => (x.recruitment_interview_questions[0]?.count ?? 0) > 0,
  );

  // 기록지의 질문 한 칸: 내 기록(자동 저장) 또는 면접관별 비교
  const noteBlock = (appId: string, q: Question) => {
    const qNotes = allNotes.filter(
      (n) => n.application_id === appId && n.question_id === q.id,
    );
    const mine = qNotes.find((n) => n.interviewer_id === me);
    if (tab === "mine" && !readOnly) {
      return (
        <NoteField
          key={q.id}
          applicationId={appId}
          questionId={q.id}
          label={q.label}
          initial={mine?.body ?? ""}
          savedAt={mine?.updated_at ?? null}
        />
      );
    }
    return (
      <div key={q.id}>
        <p className="text-sm font-semibold">{q.label}</p>
        {qNotes.length === 0 ? (
          <p className="mt-2 text-sm text-muted">아직 기록이 없습니다.</p>
        ) : (
          <ul className="mt-2 space-y-2">
            {qNotes.map((n) => (
              <li
                key={n.interviewer_id}
                className="rounded-lg bg-zinc-50 p-4 text-sm dark:bg-zinc-900"
              >
                <p className="text-xs font-semibold">
                  {n.interviewer?.display_name ?? "면접관"}
                  {n.interviewer_id === me && " (나)"}
                </p>
                <p className="mt-2 whitespace-pre-wrap break-words">{n.body}</p>
              </li>
            ))}
          </ul>
        )}
      </div>
    );
  };

  return (
    <>
      <PageHeader
        icon="user"
        title={readOnly ? "면접 기록" : "면접 관리"}
        description={r.title}
        actions={
          <>
            <Badge tone={PHASE_TONES[phase]}>
              {PHASE_LABELS[phase]}
              {phase === "SCHEDULED" &&
                ` ${formatDateTime(r.results_published_at)}`}
            </Badge>
            {isExecutive && (phase === "CLOSED" || phase === "SCHEDULED") && (
              <FinishInterviewButton
                id={r.id}
                scheduledAt={
                  phase === "SCHEDULED" ? r.results_published_at : null
                }
                undecided={
                  (apps ?? []).filter((a) => !a.recruitment_results[0]).length
                }
              />
            )}
            <SecondaryLinkButton
              href={`/recruitment/${r.id}`}
              icon="arrow-left"
            >
              지원서 목록
            </SecondaryLinkButton>
          </>
        }
      />

      <details
        open={shared.length === 0 && editable}
        className="group rounded-xl border border-zinc-200 bg-surface dark:border-zinc-800"
      >
        <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-2 px-4 py-4">
          <span>
            <span className="text-lg font-semibold">면접 질문</span>
            <span className="ml-2 text-sm text-muted">
              공통 {shared.filter((q) => !q.department_id).length}개 · 부서별{" "}
              {shared.filter((q) => q.department_id).length}개
            </span>
          </span>
          <span className="text-action text-action-secondary inline-flex min-h-12 items-center px-4 text-sm font-semibold">
            <span className="group-open:hidden">
              {editable ? "펼쳐서 관리" : "펼쳐 보기"}
            </span>
            <span className="hidden group-open:inline">접기</span>
          </span>
        </summary>
        <div className="space-y-4 border-t border-zinc-200 p-4 dark:border-zinc-800">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <p className="text-sm text-muted">
              공통 질문은 모든 지원자에게, 부서별 질문은 그 부서를
              1지망·2지망으로 고른 지원자에게 나옵니다.
            </p>
            {editable && importable.length > 0 && (
              <DialogButton
                label="불러오기"
                title="지난 공고 면접 질문 불러오기"
                icon="download"
              >
                <ActionForm
                  action={importInterviewQuestions}
                  submitLabel="불러오기"
                >
                  <input type="hidden" name="recruitmentId" value={r.id} />
                  <SelectField
                    id="iv-import"
                    label="공고"
                    name="sourceId"
                    required
                    options={importable.map((x) => ({
                      value: x.id,
                      label: `${x.title} (질문 ${x.recruitment_interview_questions[0]?.count}개)`,
                    }))}
                    hint="부서별 질문은 같은 이름의 모집 국이 있을 때만 가져옵니다. 같은 질문은 건너뜁니다."
                  />
                </ActionForm>
              </DialogButton>
            )}
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            {[
              {
                key: "common",
                title: "공통 질문",
                deptId: null as string | null,
              },
              ...depts.map((d) => ({
                key: d.id,
                title: `${d.name} 질문`,
                deptId: d.id as string | null,
              })),
            ].map((g) => (
              <section
                key={g.key}
                className="rounded-xl border border-zinc-200 p-4 dark:border-zinc-800"
              >
                <h3 className="mb-2 font-semibold">{g.title}</h3>
                <QuestionList
                  recruitmentId={r.id}
                  departmentId={g.deptId}
                  editable={editable}
                  items={shared
                    .filter((q) => q.department_id === g.deptId)
                    .sort(byOrder)}
                />
              </section>
            ))}
          </div>
        </div>
      </details>

      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold">면접자 {cards.length}명</h2>
            <p className="text-sm text-muted">
              {readOnly
                ? "결과를 발표해 면접 기록은 읽기만 할 수 있습니다. 카드를 눌러 면접관별 기록을 봅니다."
                : "카드를 눌러 면접 기록을 적고, 칸 사이로 끌어 옮기거나 면접 완료 카드의 버튼으로 결과를 정합니다."}
            </p>
          </div>
          <ViewSelect
            label="부서"
            icon="filter"
            value={filter}
            options={[
              { value: "", label: "전체 부서", href: base },
              ...depts.map((d) => ({
                value: d.id,
                label: d.name,
                href: `${base}?dept=${d.id}`,
              })),
            ]}
          />
        </div>
        {cards.length === 0 ? (
          <EmptyState
            title="면접할 지원자가 없습니다"
            description="제출된 지원서가 여기에 칸별로 모입니다."
          />
        ) : (
          <InterviewBoard
            openId={openId}
            canDecide={canDecide}
            readOnly={readOnly}
            departments={depts}
            cards={cards.map((c) => ({
              id: c.id,
              name: c.name,
              time: c.iv?.scheduled_at ? formatDateTime(c.iv.scheduled_at) : "",
              choices: c.choices.map((d) => deptName.get(d) ?? ""),
              firstChoiceId: c.choices[0] ?? "",
              passedDept:
                c.res?.result === "PASSED"
                  ? (deptName.get(c.res.department_id ?? "") ?? null)
                  : null,
              stage: c.stage,
              noteCount: c.noteCount,
              href: href({ app: c.id, ...(tab === "compare" ? { tab } : {}) }),
            }))}
          />
        )}
      </section>

      {open && (
        <>
          {/* 뒤 화면을 어둡게 덮고, 누르면 기록지를 닫는다 */}
          <Link
            href={href({})}
            scroll={false}
            aria-label="면접 기록지 닫기"
            tabIndex={-1}
            className="fixed inset-0 z-30 bg-black/40"
          />
          <aside
            aria-label={`${open.name} 면접 기록지`}
            className="fixed inset-y-0 right-0 z-40 flex w-full flex-col bg-white shadow-xl sm:w-[40rem] dark:bg-zinc-950"
          >
            <header className="flex items-start justify-between gap-2 border-b border-zinc-200 px-6 py-4 dark:border-zinc-800">
              <div className="min-w-0">
                <h2 className="flex flex-wrap items-center gap-2 text-xl font-bold">
                  면접 기록지
                  <Badge
                    tone={
                      open.stage === "PASSED"
                        ? "success"
                        : open.stage === "FAILED"
                          ? "danger"
                          : "neutral"
                    }
                  >
                    {open.stage === "PASSED"
                      ? `${deptName.get(open.res?.department_id ?? "")} 합격`
                      : open.stage === "FAILED"
                        ? "불합격"
                        : open.stage === "DONE"
                          ? "면접 완료"
                          : "면접 전"}
                  </Badge>
                </h2>
                <p className="mt-2 text-sm text-muted">
                  지원자 정보와 면접 기록을 확인합니다.
                </p>
              </div>
              <Link
                href={href({})}
                scroll={false}
                aria-label="닫기"
                className="inline-flex size-12 shrink-0 items-center justify-center rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                <Icon name="close" />
              </Link>
            </header>

            <div className="flex-1 space-y-6 overflow-y-auto px-6 py-6">
              <Block title="지원자 정보">
                <dl className="divide-y divide-zinc-200 text-sm dark:divide-zinc-800">
                  {[
                    { label: "이름", value: open.name },
                    {
                      label: "학번",
                      value: (
                        <span className="tabular-nums">{open.student_no}</span>
                      ),
                    },
                    {
                      label: "연락처",
                      value: (
                        <a
                          href={`tel:${open.phone}`}
                          className="tabular-nums hover:underline"
                        >
                          {open.phone}
                        </a>
                      ),
                    },
                    ...open.choices.map((d, i) => ({
                      label: `${i + 1}지망 부서`,
                      value: deptName.get(d),
                    })),
                    {
                      label: "면접 일시",
                      value: (
                        <span className="flex flex-wrap items-center justify-between gap-2">
                          {open.iv?.scheduled_at
                            ? formatDateTime(open.iv.scheduled_at)
                            : "미정"}
                          {editable && (
                            <DialogButton
                              label="일정 정하기"
                              title={`${open.name} 면접 일정`}
                            >
                              <ActionForm
                                action={saveInterview}
                                submitLabel="일정 저장"
                              >
                                <input
                                  type="hidden"
                                  name="applicationId"
                                  value={open.id}
                                />
                                <DateTimePicker
                                  label="면접 시각"
                                  name="scheduledAt"
                                  defaultValue={isoToSeoulLocal(
                                    open.iv?.scheduled_at,
                                  )}
                                  hint="비우면 시각 미정으로 둡니다."
                                />
                              </ActionForm>
                            </DialogButton>
                          )}
                        </span>
                      ),
                    },
                  ].map((row) => (
                    <div
                      key={row.label}
                      className="grid grid-cols-[7rem_1fr] items-center gap-2 py-4"
                    >
                      <dt className="text-muted">{row.label}</dt>
                      <dd className="min-w-0 break-words">{row.value}</dd>
                    </div>
                  ))}
                </dl>
              </Block>

              <details className="group">
                <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-2">
                  <span className="text-lg font-bold">지원서 내용</span>
                  <span className="text-action text-action-secondary inline-flex min-h-12 items-center px-4 text-sm font-semibold">
                    <span className="group-open:hidden">펼치기</span>
                    <span className="hidden group-open:inline">접기</span>
                  </span>
                </summary>
                <div className="mt-4">
                  {openAnswers.length === 0 ? (
                    <p className="text-sm text-muted">
                      질문이 없는 모집입니다.
                    </p>
                  ) : (
                    <ol className="space-y-6">
                      {openAnswers.map((x, i) => (
                        <li key={x.question_id}>
                          <p className="font-semibold leading-relaxed">
                            {i + 1}. {x.question_label}
                          </p>
                          <div className="mt-2 whitespace-pre-wrap break-words rounded-xl bg-zinc-100 p-4 text-sm leading-relaxed dark:bg-zinc-900">
                            {x.answer ? (
                              x.answer.split("\n").map((line, j) => (
                                <span key={j} className="block">
                                  {/^https?:\/\//.test(line) ? (
                                    <a
                                      href={line}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="underline"
                                    >
                                      {line}
                                    </a>
                                  ) : (
                                    line || " "
                                  )}
                                </span>
                              ))
                            ) : (
                              <span className="text-muted">(답 없음)</span>
                            )}
                          </div>
                        </li>
                      ))}
                    </ol>
                  )}
                  <Link
                    href={`/recruitment/${r.id}/applications/${open.id}`}
                    className="text-action text-action-secondary mt-4 inline-flex min-h-12 items-center px-4 text-sm"
                  >
                    지원서 메모 보기
                  </Link>
                </div>
              </details>

              {!readOnly && (
                <nav
                  aria-label="면접 기록 보기"
                  className="sticky -top-6 z-10 -mx-6 flex gap-2 border-b border-zinc-200 bg-white px-6 dark:border-zinc-800 dark:bg-zinc-950"
                >
                  {[
                    { key: "mine", label: "내 기록" },
                    { key: "compare", label: "면접관별 비교" },
                  ].map((t) => (
                    <Link
                      key={t.key}
                      href={href({
                        app: open.id,
                        ...(t.key === "compare" ? { tab: "compare" } : {}),
                      })}
                      scroll={false}
                      aria-current={tab === t.key ? "page" : undefined}
                      className="-mb-px inline-flex min-h-12 items-center border-b-2 border-transparent px-4 text-sm aria-[current]:border-accent aria-[current]:font-semibold"
                    >
                      {t.label}
                    </Link>
                  ))}
                </nav>
              )}

              <Block title="공통 질문">
                <QuestionNotes
                  items={shared.filter((q) => !q.department_id).sort(byOrder)}
                  render={(q) => noteBlock(open.id, q)}
                />
              </Block>
              {open.choices.map((d) => (
                <Block key={d} title={`${deptName.get(d)} 질문`}>
                  <QuestionNotes
                    items={shared
                      .filter((q) => q.department_id === d)
                      .sort(byOrder)}
                    render={(q) => noteBlock(open.id, q)}
                  />
                </Block>
              ))}
              <Block title="기타 질문">
                <div className="space-y-6">
                  {qs
                    .filter((q) => q.application_id === open.id)
                    .sort(byOrder)
                    .map((q) => noteBlock(open.id, q))}
                  {tab === "mine" && !readOnly && phase !== "CANCELED" && (
                    <details className="rounded-xl border border-dashed border-zinc-300 p-4 dark:border-zinc-700">
                      <summary className="cursor-pointer text-sm font-semibold">
                        이 지원자에게만 묻는 질문 관리
                      </summary>
                      <div className="mt-2">
                        <QuestionList
                          recruitmentId={r.id}
                          applicationId={open.id}
                          editable
                          placeholder="이 지원자에게 더 묻는 질문"
                          items={qs
                            .filter((q) => q.application_id === open.id)
                            .sort(byOrder)}
                        />
                      </div>
                    </details>
                  )}
                </div>
              </Block>
            </div>

            {phase !== "CANCELED" &&
              !readOnly &&
              (open.stage === "BEFORE" || canDecide) && (
                <footer className="flex flex-wrap justify-end gap-2 border-t border-zinc-200 px-6 py-4 dark:border-zinc-800">
                  <StageButtons
                    applicationId={open.id}
                    stage={open.stage}
                    canDecide={canDecide}
                    departments={depts}
                    firstChoiceId={open.choices[0] ?? ""}
                  />
                </footer>
              )}
          </aside>
        </>
      )}
    </>
  );
}

function Block({
  title,
  action,
  children,
}: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-lg font-bold">{title}</h3>
        {action}
      </div>
      {children}
    </section>
  );
}

function QuestionNotes({
  items,
  render,
}: {
  items: Question[];
  render: (q: Question) => ReactNode;
}) {
  if (items.length === 0)
    return <p className="text-sm text-muted">질문이 없습니다.</p>;
  return <div className="space-y-6">{items.map(render)}</div>;
}
