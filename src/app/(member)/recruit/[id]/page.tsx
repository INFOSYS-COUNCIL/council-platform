import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ActionForm } from "@/components/ui/action-form";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Section } from "@/components/ui/detail";
import { SelectField, TextareaField, TextField } from "@/components/ui/form-field";
import { PageHeader } from "@/components/ui/page-header";
import { requireUser } from "@/lib/auth/session";
import { formatDateTime } from "@/lib/dates";
import { PHASE_LABELS, PHASE_TONES, recruitmentPhase } from "@/lib/recruitment";
import { createClient } from "@/lib/supabase/server";
import { submitApplication, withdrawApplication } from "../actions";

export const metadata: Metadata = { title: "모집 공고" };

export default function Page(props: PageProps<"/recruit/[id]">) {
  return (
    <Suspense fallback={<p role="status">불러오는 중…</p>}>
      <Content params={props.params} />
    </Suspense>
  );
}

async function Content({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const userId = await requireUser(`/recruit/${id}`);
  const supabase = await createClient();
  const { data: r } = await supabase
    .from("recruitments")
    .select(
      "id, title, description, status, starts_at, ends_at, results_published_at, recruitment_departments(id, name, description, sort_order), recruitment_questions(id, label, description, kind, required, max_length, options, sort_order)",
    )
    .eq("id", id)
    .neq("status", "DRAFT")
    .maybeSingle();
  if (!r) notFound();
  const { data: app } = await supabase
    .from("recruitment_applications")
    .select("id, status, submitted_at, updated_at, recruitment_choices(priority, department_id), recruitment_answers(question_id, answer), recruitment_results(result, department_id)")
    .eq("recruitment_id", id)
    .eq("user_id", userId)
    .maybeSingle();

  const phase = recruitmentPhase(r);
  const depts = [...r.recruitment_departments].sort((a, b) => a.sort_order - b.sort_order);
  const questions = [...r.recruitment_questions].sort((a, b) => a.sort_order - b.sort_order);
  const deptName = new Map(depts.map((d) => [d.id, d.name]));
  const choice = (n: number) => app?.recruitment_choices.find((c) => c.priority === n)?.department_id ?? "";
  const answer = (q: string) => app?.recruitment_answers.find((a) => a.question_id === q)?.answer ?? "";
  const submitted = app?.status === "SUBMITTED";
  const result = app?.recruitment_results[0];
  const deptOptions = depts.map((d) => ({ value: d.id, label: d.name }));

  return (
    <div className="space-y-6">
      <PageHeader
        icon="user"
        title={r.title}
        description={`${formatDateTime(r.starts_at)} ~ ${formatDateTime(r.ends_at)}`}
        actions={<Badge tone={PHASE_TONES[phase]}>{PHASE_LABELS[phase]}</Badge>}
      />
      {phase === "CANCELED" && <Alert>취소된 모집입니다.</Alert>}

      {phase === "RESULTS" && submitted && (
        <Section title="결과">
          {!result ? (
            <p className="text-sm">결과가 정해지지 않았습니다. 학생회에 문의해 주세요.</p>
          ) : result.result === "PASSED" ? (
            <p className="text-lg font-semibold text-accent">
              {deptName.get(result.department_id ?? "")} 합격을 축하합니다!
            </p>
          ) : (
            <p className="text-sm">아쉽게도 이번 모집에는 함께하지 못하게 되었습니다. 지원해 주셔서 감사합니다.</p>
          )}
        </Section>
      )}

      {r.description && <p className="whitespace-pre-wrap text-sm leading-relaxed">{r.description}</p>}

      <Section title="모집 국">
        <ul className="grid gap-3 sm:grid-cols-2">
          {depts.map((d) => (
            <li key={d.id} className="rounded-xl border border-zinc-200 p-4 dark:border-zinc-800">
              <p className="font-semibold">{d.name}</p>
              {d.description && <p className="mt-1 whitespace-pre-wrap text-sm text-muted">{d.description}</p>}
            </li>
          ))}
        </ul>
      </Section>

      {app && (
        <p className="text-sm text-muted">
          {submitted
            ? `지원서를 냈습니다 (마지막 수정 ${formatDateTime(app.updated_at)}).`
            : "지원을 취소했습니다."}
          {phase !== "OPEN" && submitted && phase !== "RESULTS" && " 결과는 공개되면 이 화면에서 볼 수 있습니다."}
        </p>
      )}

      {phase === "OPEN" && (
        <Section title={submitted ? "지원서 고치기" : "지원하기"}>
          <ActionForm
            key={app?.updated_at ?? "new"}
            action={submitApplication}
            submitLabel={submitted ? "고친 내용 제출" : "지원서 제출"}
            className="max-w-2xl space-y-4"
          >
            <input type="hidden" name="recruitmentId" value={r.id} />
            <p className="text-sm text-muted">
              이름·학번·전화번호는 내 계정에 적은 정보로 함께 제출됩니다. 마감 전까지 고칠 수 있습니다.
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              <SelectField
                id="choice1"
                label="1지망"
                name="choice1"
                required
                placeholder="고르세요"
                options={deptOptions}
                defaultValue={choice(1)}
              />
              <SelectField
                id="choice2"
                label="2지망"
                name="choice2"
                placeholder="없음"
                options={deptOptions}
                defaultValue={choice(2)}
                hint="1지망과 다른 국을 고릅니다."
              />
            </div>
            {questions.map((q) =>
              q.kind === "SINGLE" || q.kind === "MULTI" ? (
                <fieldset key={q.id} className="space-y-1.5">
                  <legend className="text-sm font-medium">
                    {q.label}
                    {q.required && <span className="ml-1 text-xs font-normal text-red-700 dark:text-red-400">(필수)</span>}
                  </legend>
                  {q.description && <p className="text-xs text-muted">{q.description}</p>}
                  {q.kind === "MULTI" && <p className="text-xs text-muted">여러 개 고를 수 있습니다.</p>}
                  {q.options.map((o) => (
                    <label key={o} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-md px-2 text-sm hover:bg-zinc-100 dark:hover:bg-zinc-800">
                      <input
                        type={q.kind === "SINGLE" ? "radio" : "checkbox"}
                        // 체크박스는 같은 이름으로 여러 값을 보내고, 서버에서 줄바꿈으로 잇는다
                        name={`${q.kind === "SINGLE" ? "q" : "m"}:${q.id}`}
                        value={o}
                        required={q.kind === "SINGLE" && q.required}
                        defaultChecked={answer(q.id).split("\n").includes(o)}
                        className="size-4 accent-accent"
                      />
                      {o}
                    </label>
                  ))}
                </fieldset>
              ) : q.kind === "LONG" ? (
                <TextareaField
                  key={q.id}
                  id={`q-${q.id}`}
                  label={q.label}
                  name={`q:${q.id}`}
                  required={q.required}
                  maxLength={q.max_length}
                  rows={6}
                  hint={[q.description, `${q.max_length}자까지`].filter(Boolean).join(" · ")}
                  defaultValue={answer(q.id)}
                />
              ) : (
                <TextField
                  key={q.id}
                  id={`q-${q.id}`}
                  label={q.label}
                  name={`q:${q.id}`}
                  type={q.kind === "LINK" ? "url" : "text"}
                  placeholder={q.kind === "LINK" ? "https://" : undefined}
                  required={q.required}
                  maxLength={q.max_length}
                  hint={q.description || undefined}
                  defaultValue={answer(q.id)}
                />
              ),
            )}
          </ActionForm>
          {submitted && (
            <div className="mt-6">
              <ActionForm
                action={withdrawApplication}
                submitLabel="지원 취소"
                variant="secondary"
                confirmMessage="지원을 취소할까요? 마감 전이면 다시 지원할 수 있습니다."
              >
                <input type="hidden" name="recruitmentId" value={r.id} />
              </ActionForm>
            </div>
          )}
        </Section>
      )}
    </div>
  );
}
