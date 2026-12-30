import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/ui/action-form";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Section } from "@/components/ui/detail";
import { SelectField } from "@/components/ui/form-field";
import { QUESTION_CARD, QuestionFields } from "../question-fields";
import { PageHeader } from "@/components/ui/page-header";
import { getMyPrivateInfo } from "@/lib/auth/private-info";
import { getCurrentUserId } from "@/lib/auth/session";
import { LinkButton } from "@/components/ui/link-button";
import { formatDateTime } from "@/lib/dates";
import {
  deadlineLabel,
  PHASE_LABELS,
  PHASE_TONES,
  recruitmentPhase,
} from "@/lib/recruitment";
import { FormDraft } from "../form-draft";
import { ResultCard } from "./result-card";
import { createClient } from "@/lib/supabase/server";
import { submitApplication } from "../actions";
import { PageSuspense } from "@/components/ui/page-suspense";

export const metadata: Metadata = { title: "모집 공고" };

export default function Page(props: PageProps<"/recruit/[id]">) {
  return (
    <PageSuspense fallback={<p role="status">불러오는 중…</p>}>
      <Content params={props.params} />
    </PageSuspense>
  );
}

async function Content({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  // 로그인 전에도 공고는 본다. 지원할 때만 로그인한다
  const userId = await getCurrentUserId();
  const supabase = await createClient();
  const { data: r } = await supabase
    .from("recruitments")
    .select(
      "id, title, description, status, starts_at, ends_at, results_published_at, ended_at, recruitment_departments(id, name, description, sort_order), recruitment_questions(id, label, description, kind, required, max_length, options, sort_order)",
    )
    .eq("id", id)
    .neq("status", "DRAFT")
    .maybeSingle();
  if (!r) notFound();
  const { data: app } = !userId
    ? { data: null }
    : await supabase
        .from("recruitment_applications")
        .select(
          "id, status, submitted_at, updated_at, recruitment_choices(priority, department_id), recruitment_answers(question_id, answer), recruitment_results(result, department_id)",
        )
        .eq("recruitment_id", id)
        .eq("user_id", userId)
        .maybeSingle();

  const phase = recruitmentPhase(r);
  const announced = phase === "RESULTS" || phase === "ENDED";
  const info = await getMyPrivateInfo();
  const noPhone = !!info && info !== "missing" && !info.phone;
  const depts = [...r.recruitment_departments].sort(
    (a, b) => a.sort_order - b.sort_order,
  );
  const questions = [...r.recruitment_questions].sort(
    (a, b) => a.sort_order - b.sort_order,
  );
  const choice = (n: number) =>
    app?.recruitment_choices.find((c) => c.priority === n)?.department_id ?? "";
  const answer = (q: string) =>
    app?.recruitment_answers.find((a) => a.question_id === q)?.answer ?? "";
  const submitted = app?.status === "SUBMITTED";
  const result = app?.recruitment_results[0];
  const deptOptions = depts.map((d) => ({ value: d.id, label: d.name }));

  return (
    <div className="space-y-6">
      <PageHeader
        icon="user"
        title={r.title}
        description={`${formatDateTime(r.starts_at)} ~ ${formatDateTime(r.ends_at)}`}
        actions={
          <div className="flex flex-wrap gap-2">
            <Badge tone={PHASE_TONES[phase]}>
              {PHASE_LABELS[phase]}
              {phase === "SCHEDULED" &&
                ` ${formatDateTime(r.results_published_at)}`}
            </Badge>
            {phase === "OPEN" && (
              <Badge tone="warning">{deadlineLabel(r.ends_at)}</Badge>
            )}
          </div>
        }
      />
      {phase === "CANCELED" && <Alert>취소된 모집입니다.</Alert>}
      {phase === "ENDED" && <Alert tone="info">종료된 모집입니다.</Alert>}

      {announced && submitted && (
        <ResultCard
          result={result?.result ?? null}
          department={depts.find((d) => d.id === result?.department_id)}
          title={r.title}
          publishedAt={r.results_published_at}
        />
      )}

      {r.description && (
        <p className="whitespace-pre-wrap text-sm leading-relaxed">
          {r.description}
        </p>
      )}

      {/* 결과를 공개한 뒤에는 모집 국 안내가 필요 없다 */}
      {!announced && (
        <Section title="모집 국">
          <ul className="grid gap-2 sm:grid-cols-2">
            {depts.map((d) => (
              <li
                key={d.id}
                className="rounded-xl border border-zinc-200 p-4 dark:border-zinc-800"
              >
                <p className="font-semibold">{d.name}</p>
                {d.description && (
                  <p className="mt-2 whitespace-pre-wrap text-sm text-muted">
                    {d.description}
                  </p>
                )}
              </li>
            ))}
          </ul>
        </Section>
      )}

      {/* 결과를 보여 줬으면 "지원서를 냈습니다"는 겹치므로 뺀다 */}
      {app && !(announced && submitted) && (
        <p className="text-sm text-muted">
          {submitted
            ? `지원서를 냈습니다 (마지막 수정 ${formatDateTime(app.updated_at)}).`
            : "지원을 취소했습니다."}
          {phase !== "OPEN" &&
            submitted &&
            !announced &&
            (phase === "SCHEDULED"
              ? ` 결과는 ${formatDateTime(r.results_published_at)}에 이 화면에서 볼 수 있습니다.`
              : " 결과는 공개되면 이 화면에서 볼 수 있습니다.")}
        </p>
      )}

      {phase === "OPEN" && !userId && (
        <Section title="지원하기">
          <div className="space-y-2">
            <p className="text-sm text-muted">
              학교 Google 계정(@hanyang.ac.kr)으로 로그인하면 이 공고에 지원할
              수 있습니다.
            </p>
            <LinkButton
              href={`/login?next=${encodeURIComponent(`/recruit/${r.id}`)}`}
            >
              로그인하고 지원하기
            </LinkButton>
          </div>
        </Section>
      )}

      {phase === "OPEN" && userId && noPhone && (
        <Section title="지원하기">
          <p className="text-sm text-muted">
            면접과 결과를 안내하려면 전화번호가 필요합니다. 내 계정에서 전화번호를
            저장한 뒤 지원해 주세요.
          </p>
          <LinkButton href="/me">전화번호 입력하기</LinkButton>
        </Section>
      )}

      {phase === "OPEN" && userId && !noPhone && (
        <Section title={submitted ? "지원서 수정" : "지원하기"}>
          <ActionForm
            key={app?.updated_at ?? "new"}
            action={submitApplication}
            submitLabel={submitted ? "수정하기" : "지원서 제출"}
            className="max-w-2xl space-y-2"
          >
            <input type="hidden" name="recruitmentId" value={r.id} />
            <FormDraft
              storageKey={`recruit-draft:${r.id}`}
              version={app?.updated_at ?? "new"}
            />
            <p className="text-sm text-muted">
              이름·학번·전화번호는 내 계정에 적은 정보로 함께 제출됩니다. 마감
              전까지 수정할 수 있습니다.
            </p>
            {/* 구글 폼처럼 질문마다 카드 하나 */}
            <fieldset className={QUESTION_CARD}>
              <legend className="sr-only">지원 국</legend>
              <p className="font-semibold">지원 국</p>
              <div className="grid gap-2 sm:grid-cols-2">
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
            </fieldset>
            <QuestionFields questions={questions} answer={answer} />
            <div className="space-y-2 rounded-xl border border-zinc-200 p-4 text-sm dark:border-zinc-800">
              <label className="flex items-start gap-2 font-medium">
                <input type="checkbox" name="consent" required defaultChecked={submitted} />
                지원서 개인정보 수집·이용에 동의합니다 (필수)
              </label>
              <p className="pl-6 text-muted">
                이름·학번·이메일·전화번호와 답변을 구성원 선발과 결과 안내에 쓰고,
                결과 발표일부터 5년 동안 보관한 뒤 지웁니다. 회장단과 지원한 국의
                국장, 지정된 검토자가 봅니다. 동의하지 않을 수 있지만, 그러면 지원할
                수 없습니다.{" "}
                <a href="/privacy" target="_blank" className="underline">
                  개인정보처리방침
                </a>
              </p>
            </div>
          </ActionForm>
        </Section>
      )}
    </div>
  );
}
