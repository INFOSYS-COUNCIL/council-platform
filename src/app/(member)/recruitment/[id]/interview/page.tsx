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
import { getCurrentUserId, requireMember } from "@/lib/auth/session";
import { formatDateTime, isoToSeoulLocal } from "@/lib/dates";
import { INTERVIEW_STAGES, interviewStage, PHASE_LABELS, PHASE_TONES, recruitmentPhase } from "@/lib/recruitment";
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
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {INTERVIEW_STAGES.map(({ stage, label }) => {
              const list = cards.filter((c) => c.stage === stage);
              return (
                <section key={stage} aria-label={`${label} ${list.length}명`} className="min-w-0 rounded-xl bg-zinc-50 p-3 dark:bg-zinc-900">
                  <h3 className="mb-3 flex items-center justify-between text-sm font-semibold">
                    {label}
                    <span className="text-muted tabular-nums">{list.length}</span>
                  </h3>
                  {list.length === 0 ? (
                    <p className="text-xs text-muted">없음</p>
                  ) : (
                    <ul className="space-y-2">
                      {list.map((c) => (
                        <li key={c.id}>
                          <Link
                            href={href({ app: c.id, ...(tab === "compare" ? { tab } : {}) })}
                            scroll={false}
                            aria-current={c.id === openId ? "true" : undefined}
                            className="block rounded-lg border border-zinc-200 bg-white p-3 text-sm hover:border-accent focus-visible:outline-2 focus-visible:outline-accent aria-[current]:border-accent dark:border-zinc-800 dark:bg-zinc-950"
                          >
                            <span className="flex items-center justify-between gap-2">
                              <span className="font-medium">{c.name}</span>
                              <span className="text-xs text-muted tabular-nums">{c.student_no}</span>
                            </span>
                            <span className="mt-1 block truncate text-xs text-muted">
                              {c.stage === "PASSED"
                                ? `${deptName.get(c.res?.department_id ?? "")} 합격`
                                : c.choices.map((d, i) => `${i + 1}지망 ${deptName.get(d)}`).join(" · ")}
                            </span>
                            <span className="mt-1 flex items-center justify-between gap-2 text-xs text-muted">
                              <span>{c.iv?.scheduled_at ? formatDateTime(c.iv.scheduled_at) : "일정 미정"}</span>
                              <span>기록 {c.noteCount}</span>
                            </span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              );
            })}
          </div>
        )}
      </Section>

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
            <dl className="grid grid-cols-[5rem_1fr] gap-x-3 gap-y-1 text-sm">
              <dt className="text-muted">학번</dt>
              <dd className="tabular-nums">{open.student_no}</dd>
              <dt className="text-muted">전화번호</dt>
              <dd>
                <a href={`tel:${open.phone}`} className="underline">{open.phone}</a>
              </dd>
              {open.choices.map((d, i) => (
                <div key={d} className="contents">
                  <dt className="text-muted">{i + 1}지망</dt>
                  <dd>{deptName.get(d)}</dd>
                </div>
              ))}
              <dt className="text-muted">지원서</dt>
              <dd>
                <Link href={`/recruitment/${r.id}/applications/${open.id}`} className="underline">
                  답변·메모 보기
                </Link>
              </dd>
            </dl>

            <section className="space-y-3">
              <h3 className="font-semibold">면접 일정</h3>
              <p className="text-sm">
                {open.iv?.scheduled_at ? formatDateTime(open.iv.scheduled_at) : "시각 미정"}
                {open.iv?.location && ` · ${open.iv.location}`}
              </p>
              {editable && (
                <DialogButton label="일정 정하기" title={`${open.name} 면접 일정`}>
                  <ActionForm action={saveInterview} submitLabel="일정 저장">
                    <input type="hidden" name="applicationId" value={open.id} />
                    <DateTimePicker label="면접 시각" name="scheduledAt" defaultValue={isoToSeoulLocal(open.iv?.scheduled_at)} hint="비우면 시각 미정으로 둡니다." />
                    <TextField id="iv-location" label="장소" name="location" maxLength={100} defaultValue={open.iv?.location ?? ""} />
                  </ActionForm>
                </DialogButton>
              )}
            </section>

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
