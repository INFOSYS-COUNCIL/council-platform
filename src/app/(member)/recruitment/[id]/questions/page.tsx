import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/ui/action-form";
import { Alert } from "@/components/ui/alert";
import { DialogButton } from "@/components/ui/dialog-button";
import { SelectField } from "@/components/ui/form-field";
import { SecondaryLinkButton } from "@/components/ui/link-button";
import { PageHeader } from "@/components/ui/page-header";
import { requireRecruitmentAccess } from "../../access";
import { createClient } from "@/lib/supabase/server";
import { importQuestions } from "../../actions";
import { QuestionCards } from "../question-cards";
import { PageSuspense } from "@/components/ui/page-suspense";

export const metadata: Metadata = { title: "지원서 질문" };

export default function Page(props: PageProps<"/recruitment/[id]/questions">) {
  return (
    <div className="min-w-0 space-y-6">
      <PageSuspense fallback={<p role="status">불러오는 중…</p>}>
        <Content params={props.params} />
      </PageSuspense>
    </div>
  );
}

async function Content({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const membership = await requireRecruitmentAccess(
    `/recruitment/${id}/questions`,
  );
  const supabase = await createClient();
  const { data: r } = await supabase
    .from("recruitments")
    .select(
      "id, title, status, recruitment_questions(id, label, description, kind, required, max_length, options, sort_order)",
    )
    .eq("id", id)
    .maybeSingle();
  if (!r) notFound();
  // 이미 낸 지원서는 낼 때의 질문 문구를 따로 저장하므로, 회장단은 언제든 고친다(취소된 공고 제외)
  // 질문은 작성 중일 때만 고친다(게시한 뒤에는 DB 트리거도 막는다)
  const editable = membership.role === "EXECUTIVE" && r.status === "DRAFT";
  const { data: sources } = editable
    ? await supabase
        .from("recruitments")
        .select("id, title, recruitment_questions(count)")
        .neq("id", id)
        .order("created_at", { ascending: false })
    : { data: [] };
  const importable = (sources ?? []).filter(
    (x) => (x.recruitment_questions[0]?.count ?? 0) > 0,
  );
  const questions = [...r.recruitment_questions].sort(
    (a, b) => a.sort_order - b.sort_order,
  );

  return (
    <>
      <PageHeader
        icon="doc"
        title="지원서 질문"
        description={r.title}
        actions={
          <>
            {editable && importable.length > 0 && (
              <DialogButton
                label="불러오기"
                title="지난 공고 질문 불러오기"
                icon="download"
              >
                <ActionForm action={importQuestions} submitLabel="불러오기">
                  <input type="hidden" name="recruitmentId" value={r.id} />
                  <SelectField
                    id="import-source"
                    label="공고"
                    name="sourceId"
                    required
                    options={importable.map((x) => ({
                      value: x.id,
                      label: `${x.title} (질문 ${x.recruitment_questions[0]?.count}개)`,
                    }))}
                    hint="그 공고의 질문을 뒤에 덧붙입니다. 같은 질문은 건너뜁니다."
                  />
                </ActionForm>
              </DialogButton>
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
      {membership.role === "EXECUTIVE" && r.status !== "DRAFT" && (
        <Alert tone="info">
          게시한 공고의 지원서 질문은 고칠 수 없습니다. 작성 중일 때만 고칩니다.
        </Alert>
      )}
      <div className="max-w-3xl">
        <QuestionCards rid={r.id} questions={questions} editable={editable} />
      </div>
    </>
  );
}
