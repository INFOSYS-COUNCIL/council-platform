import type { Metadata } from "next";
import Link from "next/link";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { FOCUS_RING } from "@/components/ui/link-button";
import { PageHeader } from "@/components/ui/page-header";
import { getCurrentUserId } from "@/lib/auth/session";
import { formatDateTime } from "@/lib/dates";
import {
  deadlineLabel,
  PHASE_LABELS,
  PHASE_TONES,
  recruitmentPhase,
  sortRecruitments,
} from "@/lib/recruitment";
import { createClient } from "@/lib/supabase/server";
import { PageSuspense } from "@/components/ui/page-suspense";

export const metadata: Metadata = { title: "학생회 모집" };

export default function Page() {
  return (
    <div className="space-y-6">
      <PageHeader
        icon="user"
        title="학생회 모집"
        description="학생회 국원 모집 공고를 보고 지원합니다."
      />
      <PageSuspense fallback={<p role="status">불러오는 중…</p>}>
        <Content />
      </PageSuspense>
    </div>
  );
}

async function Content() {
  // 로그인 전에도 공고는 본다(지원 여부 표시만 빠진다)
  const userId = await getCurrentUserId();
  const supabase = await createClient();
  // 작성 중 공고는 RLS가 학생에게 숨긴다. 취소된 공고는 여기서 뺀다
  const [{ data: list, error }, { data: mine }] = await Promise.all([
    supabase
      .from("recruitments")
      .select("id, title, status, starts_at, ends_at, results_published_at, ended_at")
      .eq("status", "PUBLISHED")
      .order("starts_at", { ascending: false }),
    userId
      ? supabase
          .from("recruitment_applications")
          .select("recruitment_id, status")
          .eq("user_id", userId)
      : { data: [] },
  ]);
  if (error)
    return <Alert>모집 공고를 불러오지 못했습니다. 다시 시도해 주세요.</Alert>;
  const applied = new Map(
    (mine ?? []).map((a) => [a.recruitment_id, a.status]),
  );
  // 종료한 모집은 지원했던 사람에게만 남겨 자기 결과를 볼 수 있게 한다
  const shown = (list ?? []).filter((r) => !r.ended_at || applied.has(r.id));
  if (shown.length === 0)
    return (
      <EmptyState
        title="모집 공고가 없습니다"
        description="모집이 열리면 여기에 공고가 올라옵니다."
      />
    );
  return (
    <ul className="grid gap-2">
      {sortRecruitments(shown).map((r) => {
        const phase = recruitmentPhase(r);
        const my = applied.get(r.id);
        return (
          <li key={r.id}>
            <Link
              href={`/recruit/${r.id}`}
              className={`block space-y-2 rounded-xl border border-zinc-200 bg-surface p-4 hover:border-accent dark:border-zinc-800 ${FOCUS_RING}`}
            >
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone={PHASE_TONES[phase]}>{PHASE_LABELS[phase]}</Badge>
                {phase === "OPEN" && (
                  <Badge tone="warning">{deadlineLabel(r.ends_at)}</Badge>
                )}
                {my === "SUBMITTED" && <Badge tone="success">지원함</Badge>}
                {my === "WITHDRAWN" && <Badge>지원 취소</Badge>}
              </div>
              <p className="truncate font-semibold">{r.title}</p>
              <p className="text-sm text-muted">
                {formatDateTime(r.starts_at)} ~ {formatDateTime(r.ends_at)}
              </p>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
