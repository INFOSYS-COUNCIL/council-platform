import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ActionForm } from "@/components/ui/action-form";
import { Badge } from "@/components/ui/badge";
import { Info, InfoList, Section } from "@/components/ui/detail";
import { SelectField, TextareaField } from "@/components/ui/form-field";
import { SecondaryLinkButton } from "@/components/ui/link-button";
import { PageHeader } from "@/components/ui/page-header";
import { requireMember } from "@/lib/auth/session";
import { formatDateTime } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";
import { addReview, setResult } from "../../../actions";

export const metadata: Metadata = { title: "지원서" };

export default function Page(props: PageProps<"/recruitment/[id]/applications/[appId]">) {
  return (
    <div className="min-w-0 space-y-6">
      <Suspense fallback={<p role="status">불러오는 중…</p>}>
        <Content params={props.params} />
      </Suspense>
    </div>
  );
}

async function Content({ params }: { params: Promise<{ id: string; appId: string }> }) {
  const { id, appId } = await params;
  const membership = await requireMember(`/recruitment/${id}/applications/${appId}`);
  const supabase = await createClient();
  // 볼 권한이 없으면 RLS가 빈 결과를 준다 → 찾을 수 없음
  const { data: a } = await supabase
    .from("recruitment_applications")
    .select(
      "id, recruitment_id, name, student_no, phone, status, submitted_at, updated_at, recruitment:recruitments(title, status), recruitment_choices(priority, department_id), recruitment_answers(question_id, question_label, answer), recruitment_results(result, department_id, decided_at)",
    )
    .eq("id", appId)
    .eq("recruitment_id", id)
    .maybeSingle();
  if (!a) notFound();
  const [{ data: depts }, { data: questions }, { data: reviews }] = await Promise.all([
    supabase.from("recruitment_departments").select("id, name, sort_order").eq("recruitment_id", id).order("sort_order"),
    supabase.from("recruitment_questions").select("id, sort_order").eq("recruitment_id", id),
    supabase
      .from("recruitment_reviews")
      .select("id, body, created_at, author:profiles(display_name)")
      .eq("application_id", appId)
      .order("created_at"),
  ]);
  const deptName = new Map((depts ?? []).map((d) => [d.id, d.name]));
  const order = new Map((questions ?? []).map((q) => [q.id, q.sort_order]));
  const answers = [...a.recruitment_answers].sort((x, y) => (order.get(x.question_id) ?? 0) - (order.get(y.question_id) ?? 0));
  const pick = (n: number) => deptName.get(a.recruitment_choices.find((c) => c.priority === n)?.department_id ?? "") ?? "없음";
  const res = a.recruitment_results[0];
  const canDecide = membership.role === "EXECUTIVE" && a.status === "SUBMITTED" && a.recruitment?.status === "PUBLISHED";

  return (
    <>
      <PageHeader
        icon="user"
        title={`${a.name} 지원서`}
        description={a.recruitment?.title}
        actions={a.status === "WITHDRAWN" ? <Badge>지원 취소</Badge> : undefined}
      />
      <div className="flex flex-wrap gap-2">
        <SecondaryLinkButton href={`/recruitment/${id}`} icon="arrow-left">
          지원서 목록
        </SecondaryLinkButton>
        <SecondaryLinkButton href={`/recruitment/${id}/interview?app=${a.id}`} icon="user">
          면접 기록지
        </SecondaryLinkButton>
      </div>
      <div className="grid gap-6 lg:grid-cols-[2fr_1fr]">
        <div className="min-w-0 space-y-6">
          <Section title="지원자">
            <InfoList>
              <Info label="이름">{a.name}</Info>
              <Info label="학번">{a.student_no}</Info>
              <Info label="전화번호">
                <a href={`tel:${a.phone}`} className="underline">{a.phone}</a>
              </Info>
              <Info label="제출 시각">{formatDateTime(a.submitted_at)}{a.updated_at !== a.submitted_at && ` (수정 ${formatDateTime(a.updated_at)})`}</Info>
              <Info label="1지망">{pick(1)}</Info>
              <Info label="2지망">{pick(2)}</Info>
            </InfoList>
          </Section>
          <Section title="지원서 내용">
            {answers.length === 0 ? (
              <p className="text-sm text-muted">질문이 없는 모집입니다.</p>
            ) : (
              <ol className="space-y-6">
                {answers.map((x, i) => (
                  <li key={x.question_id}>
                    <p className="font-semibold leading-relaxed">
                      {i + 1}. {x.question_label}
                    </p>
                    <div className="mt-2 whitespace-pre-wrap break-words rounded-xl bg-zinc-100 p-4 text-sm leading-relaxed dark:bg-zinc-900">
                      {x.answer
                        ? x.answer.split("\n").map((line, j) => (
                            <span key={j} className="block">
                              {/^https?:\/\//.test(line) ? (
                                <a href={line} target="_blank" rel="noopener noreferrer" className="underline">{line}</a>
                              ) : (
                                line || " "
                              )}
                            </span>
                          ))
                        : <span className="text-muted">(답 없음)</span>}
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </Section>
        </div>

        <div className="min-w-0 space-y-6">
          <Section title="결과">
            <p className="mb-3 text-sm">
              {!res ? "미정" : res.result === "PASSED" ? `${deptName.get(res.department_id ?? "")} 합격` : "불합격"}
            </p>
            {canDecide && (
              // 저장 뒤 폼이 비워지면 옛 기본값으로 돌아가므로, 저장된 값이 바뀌면 새로 그린다
              <ActionForm key={`${res?.result}-${res?.department_id}`} action={setResult} submitLabel="결과 저장">
                <input type="hidden" name="applicationId" value={a.id} />
                <SelectField
                  id="result"
                  label="결과"
                  name="result"
                  options={[
                    { value: "", label: "미정" },
                    { value: "PASSED", label: "합격" },
                    { value: "FAILED", label: "불합격" },
                  ]}
                  defaultValue={res?.result ?? ""}
                />
                <SelectField
                  id="departmentId"
                  label="합격 국"
                  name="departmentId"
                  placeholder="미정"
                  options={(depts ?? []).map((d) => ({ value: d.id, label: d.name }))}
                  defaultValue={res?.department_id ?? ""}
                  hint="합격일 때만 씁니다. 지망하지 않은 국도 고를 수 있습니다."
                />
              </ActionForm>
            )}
          </Section>
          <Section title={`메모 ${reviews?.length ?? 0}`}>
            <ul className="space-y-3">
              {(reviews ?? []).map((m) => (
                <li key={m.id} className="rounded-lg bg-zinc-50 p-3 text-sm dark:bg-zinc-900">
                  <p className="whitespace-pre-wrap break-words">{m.body}</p>
                  <p className="mt-1 text-xs text-muted">
                    {m.author?.display_name} · {formatDateTime(m.created_at)}
                  </p>
                </li>
              ))}
            </ul>
            <ActionForm action={addReview} submitLabel="메모 남기기" className="mt-3 space-y-3">
              <input type="hidden" name="applicationId" value={a.id} />
              <TextareaField id="review" label="메모" name="body" required maxLength={2000} rows={3} hint="검토한 사람끼리만 봅니다. 지우거나 고칠 수 없습니다." />
            </ActionForm>
          </Section>
        </div>
      </div>
    </>
  );
}
