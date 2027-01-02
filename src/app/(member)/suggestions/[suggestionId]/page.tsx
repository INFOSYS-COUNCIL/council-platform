import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/ui/action-form";
import { Alert } from "@/components/ui/alert";
import { SuggestionStatusBadge } from "@/components/ui/badge";
import { Section, Skeleton } from "@/components/ui/detail";
import { SecondaryLinkButton } from "@/components/ui/link-button";
import { PageHeader } from "@/components/ui/page-header";
import { requireUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { withdrawSuggestion } from "../actions";
import { PageSuspense } from "@/components/ui/page-suspense";

export const metadata: Metadata = {
  title: "문의 상세",
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function SuggestionPage(
  props: PageProps<"/suggestions/[suggestionId]">,
) {
  return (
    <PageSuspense fallback={<Skeleton />}>
      <SuggestionDetail params={props.params} />
    </PageSuspense>
  );
}

async function SuggestionDetail({
  params,
}: {
  params: Promise<{ suggestionId: string }>;
}) {
  const { suggestionId } = await params;
  const me = await requireUser(`/suggestions/${suggestionId}`);
  if (!UUID.test(suggestionId)) notFound();

  const supabase = await createClient();
  // 작성자 화면: 내가 쓴 문의만 연다. 처리자는 /council/suggestions에서 본다
  const { data: own } = await supabase
    .from("suggestion_authors")
    .select("suggestion_id")
    .eq("suggestion_id", suggestionId)
    .eq("author_user_id", me)
    .maybeSingle();
  if (!own) notFound();

  const [{ data: s, error }, { data: answers, error: answersError }] =
    await Promise.all([
      supabase
        .from("suggestions")
        .select("id, title, content, status, created_at, withdrawn_at")
        .eq("id", suggestionId)
        .single(),
      // 작성자 화면에는 공개 답변만. 작성자가 학생회 처리자이기도 하면 RLS가 내부 메모까지 돌려주므로 여기서 거른다
      supabase
        .from("suggestion_messages")
        .select("id, body, created_at, updated_at")
        .eq("suggestion_id", suggestionId)
        .eq("message_type", "AUTHOR_VISIBLE")
        .not("approved_at", "is", null)
        .order("created_at"),
    ]);
  if (error) return <Alert>불러오지 못했습니다. 새로고침해 주세요.</Alert>;

  return (
    <div className="space-y-6">
      <PageHeader
        icon="chat"
        title={s.title}
        description={`${new Date(s.created_at).toLocaleDateString("ko-KR", { timeZone: "Asia/Seoul" })} 제출`}
        actions={<SuggestionStatusBadge status={s.status} />}
      />
      <p>
        <SecondaryLinkButton icon="arrow-left" href="/suggestions">내 문의</SecondaryLinkButton>
      </p>
      {s.withdrawn_at && <Alert tone="info">철회한 문의입니다.</Alert>}

      <Section title="내용">
        <p className="whitespace-pre-wrap rounded-xl border border-zinc-200 bg-surface p-4 dark:border-zinc-800 dark:bg-zinc-900">
          {s.content}
        </p>
      </Section>

      <Section title="학생회 답변">
        {answersError ? (
          <Alert>답변을 불러오지 못했습니다. 새로고침해 주세요.</Alert>
        ) : !answers || answers.length === 0 ? (
          <p className="text-sm">아직 답변이 없습니다.</p>
        ) : (
          <ol className="space-y-2">
            {answers.map((a) => (
              <li
                key={a.id}
                className="rounded-md border-l-4 border-coral-500 bg-coral-50 p-4 dark:bg-zinc-900"
              >
                <p className="whitespace-pre-wrap">{a.body}</p>
                <p className="mt-2 text-xs text-zinc-600 dark:text-zinc-400">
                  {new Date(a.updated_at ?? a.created_at).toLocaleString(
                    "ko-KR",
                    {
                      timeZone: "Asia/Seoul",
                      dateStyle: "short",
                      timeStyle: "short",
                    },
                  )}
                  {a.updated_at && " · 수정됨"}
                </p>
              </li>
            ))}
          </ol>
        )}
      </Section>

      {s.status === "RECEIVED" && (
        <ActionForm
          action={withdrawSuggestion}
          submitLabel="문의 철회"
          variant="secondary"
          confirmMessage="문의를 철회하면 되돌릴 수 없습니다. 철회할까요?"
        >
          <input type="hidden" name="suggestion_id" value={s.id} />
        </ActionForm>
      )}
    </div>
  );
}
