import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ActionForm } from "@/components/ui/action-form";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { DialogButton } from "@/components/ui/dialog-button";
import { EmptyState } from "@/components/ui/empty-state";
import { FOCUS_RING } from "@/components/ui/link-button";
import { PageHeader } from "@/components/ui/page-header";
import { requireMember } from "@/lib/auth/session";
import { formatDateTime } from "@/lib/dates";
import { PHASE_LABELS, PHASE_TONES, recruitmentPhase } from "@/lib/recruitment";
import { createClient } from "@/lib/supabase/server";
import { saveRecruitment } from "./actions";
import { RecruitmentFields } from "./recruitment-fields";
import { termOptions } from "./terms";

export const metadata: Metadata = { title: "학생회 모집" };

export default function Page() {
  return (
    <div className="space-y-6">
      <Suspense fallback={<p role="status">불러오는 중…</p>}>
        <Content />
      </Suspense>
    </div>
  );
}

async function Content() {
  const membership = await requireMember("/recruitment");
  const isExecutive = membership.role === "EXECUTIVE";
  const supabase = await createClient();
  // 작성 중 공고는 회장단·열람자에게만 온다(RLS)
  const { data: list, error } = await supabase
    .from("recruitments")
    .select("id, title, status, starts_at, ends_at, results_published_at, term:terms(name), recruitment_applications(count)")
    .order("created_at", { ascending: false });
  const terms = isExecutive ? await termOptions(supabase) : [];

  return (
    <>
      <PageHeader
        icon="user"
        title="학생회 모집"
        description="국원 모집 공고를 만들고 지원서를 검토합니다. 국장은 자기 국을 지망한 지원서를, 열람자는 지정된 공고의 지원서를 봅니다."
        actions={
          isExecutive && (
            <DialogButton label="+ 새 모집" title="새 모집 공고">
              <ActionForm action={saveRecruitment} submitLabel="만들기">
                <RecruitmentFields terms={terms} />
              </ActionForm>
            </DialogButton>
          )
        }
      />
      {error ? (
        <Alert>모집 공고를 불러오지 못했습니다. 다시 시도해 주세요.</Alert>
      ) : !list || list.length === 0 ? (
        <EmptyState title="모집 공고가 없습니다" description={isExecutive ? "새 모집 버튼으로 공고를 만듭니다." : "회장단이 공고를 만들면 여기에 보입니다."} />
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {list.map((r) => {
            const phase = recruitmentPhase(r);
            return (
              <li key={r.id}>
                <Link
                  href={`/recruitment/${r.id}`}
                  className={`block space-y-2 rounded-xl border border-zinc-200 bg-surface p-4 hover:border-accent dark:border-zinc-800 ${FOCUS_RING}`}
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone={PHASE_TONES[phase]}>{PHASE_LABELS[phase]}</Badge>
                    <span className="text-xs text-muted">{r.term?.name}</span>
                  </div>
                  <p className="font-semibold">{r.title}</p>
                  <p className="text-sm text-muted">
                    {formatDateTime(r.starts_at)} ~ {formatDateTime(r.ends_at)}
                  </p>
                  {isExecutive && <p className="text-sm">지원 {r.recruitment_applications[0]?.count ?? 0}건</p>}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
