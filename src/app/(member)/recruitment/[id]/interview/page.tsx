import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ActionForm } from "@/components/ui/action-form";
import { Badge } from "@/components/ui/badge";
import { DateTimePicker } from "@/components/ui/date-time-picker";
import { Section } from "@/components/ui/detail";
import { DialogButton } from "@/components/ui/dialog-button";
import { EmptyState } from "@/components/ui/empty-state";
import { SelectField, TextareaField, TextField } from "@/components/ui/form-field";
import { ManageMenu } from "@/components/ui/manage-menu";
import { PageHeader } from "@/components/ui/page-header";
import { ViewSelect } from "@/components/ui/select-menu";
import { InterviewBoard } from "./interview-board";
import { getCurrentUserId, requireMember } from "@/lib/auth/session";
import { formatDateTime, isoToSeoulLocal } from "@/lib/dates";
import { interviewStage, PHASE_LABELS, PHASE_TONES, recruitmentPhase } from "@/lib/recruitment";
import { createClient } from "@/lib/supabase/server";
import {
  deleteInterviewQuestion,
  importInterviewQuestions,
  moveInterviewQuestion,
  saveInterview,
  saveInterviewNote,
  saveInterviewQuestion,
  setInterviewDone,
  setResult,
} from "../../actions";

export const metadata: Metadata = { title: "면접 관리" };

export default function Page(props: PageProps<"/recruitment/[id]/interview">) {
  return (
    <div className="min-w-0 space-y-6">
      <Suspense fallback={<p role="status">불러오는 중…</p>}>
        <Content params={props.params} searchParams={props.searchParams} />
      </Suspense>
    </div>
  );
}

type Question = { id: string; label: string; department_id: string | null; sort_order: number };
type Dept = { id: string; name: string; sort_order: number };

// 공통 질문 묶음 + 국별 묶음. deptIds를 주면 그 국 묶음만
function questionGroups(questions: Question[], depts: Dept[], deptIds?: string[]) {
  const sorted = [...questions].sort((a, b) => a.sort_order - b.sort_order);
  return [
    { key: "common", title: "공통 질문", deptId: null as string | null, items: sorted.filter((q) => !q.department_id) },
    ...depts
      .filter((d) => !deptIds || deptIds.includes(d.id))
      .map((d) => ({ key: d.id, title: `${d.name} 질문`, deptId: d.id as string | null, items: sorted.filter((q) => q.department_id === d.id) })),
  ];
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
  const one = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : "");
  const filter = one("dept");
  const openId = one("app");
  const tab = one("tab") === "compare" ? "compare" : "mine";
  const membership = await requireMember(`/recruitment/${id}/interview`);
  const isExecutive = membership.role === "EXECUTIVE";
  const me = await getCurrentUserId();
  const supabase = await createClient();

  const { data: r } = await supabase
    .from("recruitments")
    .select("id, title, status, starts_at, ends_at, results_published_at, recruitment_departments(id, name, sort_order)")
    .eq("id", id)
    .maybeSingle();
  if (!r) notFound();
  // RLS: 면접 질문은 면접관만, 지원서·기록은 볼 수 있는 지원서만
  const [{ data: questions }, { data: apps }, { data: notes }, { data: sources }] = await Promise.all([
    supabase.from("recruitment_interview_questions").select("id, label, department_id, sort_order").eq("recruitment_id", id),
    supabase
      .from("recruitment_applications")
      .select(
        "id, name, student_no, phone, status, recruitment_choices(priority, department_id), recruitment_results(result, department_id), recruitment_interviews(scheduled_at, location, done_at)",
      )
      .eq("recruitment_id", id)
      .eq("status", "SUBMITTED")
      .order("submitted_at"),
    supabase
      .from("recruitment_interview_notes")
      .select("application_id, question_id, interviewer_id, body, updated_at, interviewer:profiles(display_name)")
      .eq("recruitment_id", id),
    isExecutive
      ? supabase.from("recruitments").select("id, title, recruitment_interview_questions(count)").neq("id", id).order("created_at", { ascending: false })
      : Promise.resolve({ data: [] }),
  ]);

  const phase = recruitmentPhase(r);
  const editable = isExecutive && phase !== "CANCELED";
  const depts = [...r.recruitment_departments].sort((a, b) => a.sort_order - b.sort_order);
  const deptName = new Map(depts.map((d) => [d.id, d.name]));
  const qs = questions ?? [];
  const allNotes = notes ?? [];
  const base = `/recruitment/${r.id}/interview`;
  const href = (extra: Record<string, string>) => {
    const q = new URLSearchParams({ ...(filter ? { dept: filter } : {}), ...extra });
    const s = q.toString();
    return s ? `${base}?${s}` : base;
  };

  const cards = (apps ?? [])
    .filter((a) => !filter || a.recruitment_choices.some((c) => c.department_id === filter) || a.recruitment_results[0]?.department_id === filter)
    .map((a) => {
      const iv = a.recruitment_interviews[0];
      const res = a.recruitment_results[0];
      const choices = [...a.recruitment_choices].sort((x, y) => x.priority - y.priority).map((c) => c.department_id);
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
        supabase.from("recruitment_answers").select("question_id, question_label, answer").eq("application_id", open.id),
        supabase.from("recruitment_questions").select("id, sort_order").eq("recruitment_id", id),
      ])
    : [{ data: [] }, { data: [] }];
  const formOrder = new Map((formQuestions ?? []).map((q) => [q.id, q.sort_order]));
  const openAnswers = [...(answers ?? [])].sort((x, y) => (formOrder.get(x.question_id) ?? 0) - (formOrder.get(y.question_id) ?? 0));
  const importable = (sources ?? []).filter((x) => (x.recruitment_interview_questions[0]?.count ?? 0) > 0);

  return (
    <>
      <PageHeader
        icon="user"
        title="면접 관리"
        description={r.title}
        actions={
          <>
            <Badge tone={PHASE_TONES[phase]}>{PHASE_LABELS[phase]}</Badge>
            {isExecutive && (
              <DialogButton label="면접 질문" title="면접 질문" placement="side" icon="doc">
                <InterviewQuestions rid={r.id} questions={qs} depts={depts} editable={editable} importable={importable} />
              </DialogButton>
            )}
          </>
        }
      />
      <p className="flex flex-wrap gap-x-4 gap-y-1">
        <Link href={`/recruitment/${r.id}`} className="text-sm text-muted underline">
          ← 공고·지원자 목록
        </Link>
      </p>

      <Section
        title={`지원자 ${cards.length}명`}
        action={
          <ViewSelect
            label="국"
            icon="filter"
            value={filter}
            options={[{ value: "", label: "모든 국", href: base }, ...depts.map((d) => ({ value: d.id, label: d.name, href: `${base}?dept=${d.id}` }))]}
          />
        }
      >
        {cards.length === 0 ? (
          <EmptyState title="면접할 지원자가 없습니다" description="제출된 지원서가 여기에 칸별로 모입니다." />
        ) : (
          <InterviewBoard
            openId={openId}
            canDecide={editable && r.status === "PUBLISHED"}
            cards={cards.map((c) => ({
              id: c.id,
              name: c.name,
              time: c.iv?.scheduled_at ? formatDateTime(c.iv.scheduled_at) : "",
              choices: c.choices.map((d) => deptName.get(d) ?? ""),
              passedDept: c.res?.result === "PASSED" ? (deptName.get(c.res.department_id ?? "") ?? null) : null,
              stage: c.stage,
              noteCount: c.noteCount,
              href: href({ app: c.id, ...(tab === "compare" ? { tab } : {}) }),
            }))}
          />
        )}
      </Section>

      {open && (
        // 뒤 화면을 어둡게 덮고, 누르면 패널을 닫는다
        <Link href={href({})} scroll={false} aria-label="면접 기록 닫기" tabIndex={-1} className="fixed inset-0 z-30 bg-black/40" />
      )}
      {open && (
        <aside
          aria-label={`${open.name} 면접`}
          className="fixed inset-0 z-40 overflow-y-auto border-zinc-200 bg-white shadow-xl sm:left-auto sm:w-[30rem] sm:border-l dark:border-zinc-800 dark:bg-zinc-950"
        >
          <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-zinc-200 bg-white px-5 py-3 dark:border-zinc-800 dark:bg-zinc-950">
            <h2 className="min-w-0 truncate text-lg font-semibold">{open.name}</h2>
            <Link href={href({})} scroll={false} className="inline-flex min-h-11 items-center px-2 text-sm underline">
              닫기
            </Link>
          </div>
          <div className="space-y-6 p-5">
            <section>
              <h3 className="text-lg font-semibold">지원자 정보</h3>
              <dl className="mt-2 divide-y divide-zinc-200 text-sm dark:divide-zinc-800">
                {[
                  { label: "이름", value: open.name },
                  { label: "학번", value: <span className="tabular-nums">{open.student_no}</span> },
                  { label: "연락처", value: <a href={`tel:${open.phone}`} className="tabular-nums hover:underline">{open.phone}</a> },
                  ...open.choices.map((d, i) => ({ label: `${i + 1}지망 부서`, value: deptName.get(d) })),
                  {
                    label: "면접 일시",
                    value: open.iv?.scheduled_at ? `${formatDateTime(open.iv.scheduled_at)}${open.iv.location ? ` · ${open.iv.location}` : ""}` : "미정",
                  },
                ].map((row) => (
                  <div key={row.label} className="grid grid-cols-[6.5rem_1fr] gap-3 py-3">
                    <dt className="text-muted">{row.label}</dt>
                    <dd className="min-w-0 break-words">{row.value}</dd>
                  </div>
                ))}
              </dl>
            </section>

            <section>
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-lg font-semibold">지원서</h3>
                <Link href={`/recruitment/${r.id}/applications/${open.id}`} className="text-sm underline">
                  메모 보기·남기기
                </Link>
              </div>
              {openAnswers.length === 0 ? (
                <p className="mt-2 text-sm text-muted">질문이 없는 모집입니다.</p>
              ) : (
                <dl className="mt-2 space-y-4 text-sm">
                  {openAnswers.map((x) => (
                    <div key={x.question_id}>
                      <dt className="font-semibold">{x.question_label}</dt>
                      <dd className="mt-1 whitespace-pre-wrap break-words leading-relaxed">
                        {/^https?:\/\//.test(x.answer) ? (
                          <a href={x.answer} target="_blank" rel="noopener noreferrer" className="underline">{x.answer}</a>
                        ) : (
                          x.answer || <span className="text-muted">(답 없음)</span>
                        )}
                      </dd>
                    </div>
                  ))}
                </dl>
              )}
            </section>

            {editable && (
              <DialogButton label="일정 정하기" title={`${open.name} 면접 일정`}>
                <ActionForm action={saveInterview} submitLabel="일정 저장">
                  <input type="hidden" name="applicationId" value={open.id} />
                  <DateTimePicker label="면접 시각" name="scheduledAt" defaultValue={isoToSeoulLocal(open.iv?.scheduled_at)} hint="비우면 시각 미정으로 둡니다." />
                  <TextField id="iv-location" label="장소" name="location" maxLength={100} defaultValue={open.iv?.location ?? ""} />
                </ActionForm>
              </DialogButton>
            )}

            <section className="space-y-3">
              <h3 className="font-semibold">진행</h3>
              {open.res ? (
                <p className="text-sm">
                  {open.res.result === "PASSED" ? `${deptName.get(open.res.department_id ?? "")} 합격` : "불합격"}
                  <span className="text-muted"> · 결과를 비우면 면접 칸으로 돌아갑니다.</span>
                </p>
              ) : (
                phase !== "CANCELED" && (
                  <ActionForm key={open.stage} action={setInterviewDone} submitLabel={open.stage === "DONE" ? "면접 전으로 되돌리기" : "면접 완료로 옮기기"} variant="secondary">
                    <input type="hidden" name="applicationId" value={open.id} />
                    <input type="hidden" name="done" value={open.stage === "DONE" ? "false" : "true"} />
                  </ActionForm>
                )
              )}
              {editable && r.status === "PUBLISHED" && (
                <ActionForm key={`${open.res?.result}-${open.res?.department_id}`} action={setResult} submitLabel="결과 저장">
                  <input type="hidden" name="applicationId" value={open.id} />
                  <SelectField
                    id="iv-result"
                    label="결과"
                    name="result"
                    options={[
                      { value: "", label: "미정" },
                      { value: "PASSED", label: "합격" },
                      { value: "FAILED", label: "불합격" },
                    ]}
                    defaultValue={open.res?.result ?? ""}
                  />
                  <SelectField
                    id="iv-dept"
                    label="합격 국"
                    name="departmentId"
                    placeholder="고르세요"
                    options={depts.map((d) => ({ value: d.id, label: d.name }))}
                    defaultValue={open.res?.department_id ?? open.choices[0] ?? ""}
                    hint="합격일 때만 씁니다. 지망하지 않은 국도 고를 수 있습니다."
                  />
                </ActionForm>
              )}
            </section>

            <section className="space-y-4">
              <nav aria-label="면접 기록 보기" className="flex gap-1 border-b border-zinc-200 dark:border-zinc-800">
                {[
                  { key: "mine", label: "내 기록" },
                  { key: "compare", label: "면접관별 비교" },
                ].map((t) => (
                  <Link
                    key={t.key}
                    href={href({ app: open.id, ...(t.key === "compare" ? { tab: "compare" } : {}) })}
                    scroll={false}
                    aria-current={tab === t.key ? "page" : undefined}
                    className="-mb-px inline-flex min-h-11 items-center border-b-2 border-transparent px-3 text-sm aria-[current]:border-accent aria-[current]:font-semibold"
                  >
                    {t.label}
                  </Link>
                ))}
              </nav>
              {questionGroups(qs, depts, open.choices).map((g) =>
                g.items.length === 0 ? null : (
                  <div key={g.key} className="space-y-3">
                    <h4 className="text-sm font-semibold text-muted">{g.title}</h4>
                    {g.items.map((q) => {
                      const qNotes = allNotes.filter((n) => n.application_id === open.id && n.question_id === q.id);
                      const mine = qNotes.find((n) => n.interviewer_id === me);
                      return tab === "mine" ? (
                        // 저장하면 폼이 비워지므로 저장 시각이 바뀌면 새로 그려 저장된 글을 다시 보인다
                        <ActionForm key={`${q.id}-${mine?.updated_at ?? "new"}`} action={saveInterviewNote} submitLabel="저장" variant="secondary">
                          <input type="hidden" name="applicationId" value={open.id} />
                          <input type="hidden" name="questionId" value={q.id} />
                          <TextareaField
                            id={`note-${q.id}`}
                            label={q.label}
                            name="body"
                            rows={3}
                            maxLength={2000}
                            defaultValue={mine?.body ?? ""}
                            hint={mine ? `저장됨 · ${formatDateTime(mine.updated_at)}` : "비우고 저장하면 내 기록을 지웁니다."}
                          />
                        </ActionForm>
                      ) : (
                        <div key={q.id}>
                          <p className="text-sm font-medium">{q.label}</p>
                          {qNotes.length === 0 ? (
                            <p className="mt-1 text-sm text-muted">아직 기록이 없습니다.</p>
                          ) : (
                            <ul className="mt-2 space-y-2">
                              {qNotes.map((n) => (
                                <li key={n.interviewer_id} className="rounded-lg bg-zinc-50 p-3 text-sm dark:bg-zinc-900">
                                  <p className="text-xs font-semibold">
                                    {n.interviewer?.display_name ?? "면접관"}
                                    {n.interviewer_id === me && " (나)"}
                                  </p>
                                  <p className="mt-1 whitespace-pre-wrap break-words">{n.body}</p>
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                      );
                    })}
                  </div>
                ),
              )}
              {qs.length === 0 && (
                <p className="text-sm text-muted">
                  면접 질문이 없습니다.{isExecutive ? " 위 \"면접 질문\"에서 공통·국별 질문을 넣어 주세요." : " 회장단이 질문을 넣으면 여기에 기록할 수 있습니다."}
                </p>
              )}
            </section>
          </div>
        </aside>
      )}
    </>
  );
}

function InterviewQuestions({
  rid,
  questions,
  depts,
  editable,
  importable,
}: {
  rid: string;
  questions: Question[];
  depts: Dept[];
  editable: boolean;
  importable: { id: string; title: string; recruitment_interview_questions: { count: number }[] }[];
}) {
  return (
    <div className="space-y-6">
      <p className="text-sm text-muted">공통 질문은 모든 지원자에게, 국별 질문은 그 국을 지망한 지원자에게 보입니다.</p>
      {editable && importable.length > 0 && (
        <ActionForm action={importInterviewQuestions} submitLabel="불러오기" variant="secondary">
          <input type="hidden" name="recruitmentId" value={rid} />
          <SelectField
            id="iv-import"
            label="지난 공고에서 불러오기"
            name="sourceId"
            required
            options={importable.map((x) => ({ value: x.id, label: `${x.title} (질문 ${x.recruitment_interview_questions[0]?.count}개)` }))}
            hint="국별 질문은 같은 이름의 모집 국이 있을 때만 가져옵니다. 같은 질문은 건너뜁니다."
          />
        </ActionForm>
      )}
      {questionGroups(questions, depts).map((g) => (
        <section key={g.key} className="space-y-2">
          <h3 className="font-semibold">{g.title}</h3>
          {g.items.length === 0 ? (
            <p className="text-sm text-muted">없음</p>
          ) : (
            <ol className="divide-y divide-zinc-200 dark:divide-zinc-800">
              {g.items.map((q, i) => (
                <li key={q.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                  <span className="min-w-0 break-words">
                    {i + 1}. {q.label}
                  </span>
                  {editable && (
                    <ManageMenu
                      title="면접 질문"
                      subtitle={q.label}
                      items={[
                        {
                          key: "edit",
                          label: "수정",
                          content: (
                            <ActionForm action={saveInterviewQuestion} submitLabel="수정 저장">
                              <input type="hidden" name="recruitmentId" value={rid} />
                              <input type="hidden" name="id" value={q.id} />
                              <TextareaField id={`ivq-${q.id}`} label="질문" name="label" required maxLength={300} rows={2} defaultValue={q.label} />
                            </ActionForm>
                          ),
                        },
                        ...(["up", "down"] as const)
                          .filter((d) => (d === "up" ? i > 0 : i < g.items.length - 1))
                          .map((d) => ({
                            key: d,
                            label: d === "up" ? "위로" : "아래로",
                            content: (
                              <ActionForm action={moveInterviewQuestion} submitLabel={d === "up" ? "위로 옮기기" : "아래로 옮기기"}>
                                <input type="hidden" name="id" value={q.id} />
                                <input type="hidden" name="direction" value={d} />
                              </ActionForm>
                            ),
                          })),
                        {
                          key: "delete",
                          label: "삭제",
                          danger: true,
                          content: (
                            <ActionForm action={deleteInterviewQuestion} submitLabel="삭제">
                              <input type="hidden" name="id" value={q.id} />
                              <p className="text-sm">이 질문을 지웁니다. 기록이 남은 질문은 지울 수 없습니다.</p>
                            </ActionForm>
                          ),
                        },
                      ]}
                    />
                  )}
                </li>
              ))}
            </ol>
          )}
          {editable && (
            <ActionForm action={saveInterviewQuestion} submitLabel="질문 추가" variant="secondary">
              <input type="hidden" name="recruitmentId" value={rid} />
              {g.deptId && <input type="hidden" name="departmentId" value={g.deptId} />}
              <TextField id={`ivq-new-${g.key}`} label={`${g.title} 추가`} name="label" required maxLength={300} />
            </ActionForm>
          )}
        </section>
      ))}
    </div>
  );
}
