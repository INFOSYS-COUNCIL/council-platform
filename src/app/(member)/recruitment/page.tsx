import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ActionForm } from "@/components/ui/action-form";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { DialogButton } from "@/components/ui/dialog-button";
import { EmptyState } from "@/components/ui/empty-state";
import { Icon } from "@/components/ui/icon";
import { FOCUS_RING } from "@/components/ui/link-button";
import { PageHeader } from "@/components/ui/page-header";
import { requireRecruitmentAccess } from "./access";
import { formatDateTime } from "@/lib/dates";
import { PHASE_LABELS, PHASE_TONES, recruitmentPhase } from "@/lib/recruitment";
import { createClient } from "@/lib/supabase/server";
import { saveRecruitment } from "./actions";
import { RecruitmentFields } from "./recruitment-fields";
import { termOptions } from "./terms";
import { PeoplePicker } from "./[id]/settings/viewer-picker";
import { ROLE_LABELS } from "@/lib/auth/roles";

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
  const membership = await requireRecruitmentAccess("/recruitment");
  const isExecutive = membership.role === "EXECUTIVE";
  const supabase = await createClient();
  // 작성 중 공고는 회장단·열람자에게만 온다(RLS)
  const { data: list, error } = await supabase
    .from("recruitments")
    .select(
      "id, title, status, starts_at, ends_at, results_published_at, term:terms(name), recruitment_applications(count)",
    )
    .order("created_at", { ascending: false });
  const [terms, { data: depts }, { data: members }] = await Promise.all([
    isExecutive ? termOptions(supabase) : Promise.resolve([]),
    isExecutive
      ? supabase
          .from("departments")
          .select("id, name")
          .eq("term_id", membership.termId!)
          .eq("is_active", true)
          .order("sort_order")
      : Promise.resolve({ data: [] }),
    // 열람자 고르기 목록: 지금 기수 구성원(회장단은 언제나 보므로 뺀다)
    isExecutive
      ? supabase
          .from("memberships")
          .select(
            "user_id, role, department_id, profile:profiles(email, display_name)",
          )
          .eq("term_id", membership.termId!)
          .eq("is_active", true)
          .neq("role", "EXECUTIVE")
      : Promise.resolve({ data: [] }),
  ]);
  const deptOf = new Map((depts ?? []).map((d) => [d.id, d.name]));
  const people = (members ?? [])
    .flatMap((m) =>
      m.profile
        ? [
            {
              email: m.profile.email,
              name: m.profile.display_name || m.profile.email,
              detail: [deptOf.get(m.department_id ?? ""), ROLE_LABELS[m.role]]
                .filter(Boolean)
                .join(" · "),
            },
          ]
        : [],
    )
    .sort((a, b) => a.name.localeCompare(b.name, "ko"));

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
                <fieldset className="space-y-2">
                  <legend className="text-sm font-semibold">모집 국</legend>
                  <p className="text-xs text-muted">
                    지금 기수 부서 중 뽑을 국을 고릅니다. 나중에 설정에서
                    더하거나 뺄 수 있습니다.
                  </p>
                  <div className="flex flex-wrap gap-x-4 gap-y-2">
                    {(depts ?? []).map((d) => (
                      <label
                        key={d.id}
                        className="flex min-h-12 items-center gap-2 text-sm"
                      >
                        <input
                          type="checkbox"
                          name="departments"
                          value={d.name}
                          defaultChecked
                          className="size-4 accent-accent"
                        />
                        {d.name}
                      </label>
                    ))}
                  </div>
                </fieldset>
                <fieldset className="space-y-2">
                  <legend className="text-sm font-semibold">
                    열람자 (선택)
                  </legend>
                  <p className="text-xs text-muted">
                    모든 지원서를 볼 면접관을 고릅니다. 회장단은 고르지 않아도
                    봅니다. 학생회 밖 사람은 만든 뒤 설정에서 이메일로 넣습니다.
                  </p>
                  <PeoplePicker name="viewers" people={people} />
                </fieldset>
              </ActionForm>
            </DialogButton>
          )
        }
      />
      {error ? (
        <Alert>모집 공고를 불러오지 못했습니다. 다시 시도해 주세요.</Alert>
      ) : !list || list.length === 0 ? (
        <EmptyState
          title="모집 공고가 없습니다"
          description={
            isExecutive
              ? "새 모집 버튼으로 공고를 만듭니다."
              : "회장단이 공고를 만들면 여기에 보입니다."
          }
        />
      ) : (
        <ul className="space-y-2">
          {list.map((r) => {
            const phase = recruitmentPhase(r);
            return (
              <li key={r.id}>
                <Link
                  href={`/recruitment/${r.id}`}
                  className={`flex flex-wrap items-center gap-x-6 gap-y-2 rounded-xl border border-zinc-200 bg-surface px-4 py-4 hover:border-accent dark:border-zinc-800 ${FOCUS_RING}`}
                >
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone={PHASE_TONES[phase]}>
                        {PHASE_LABELS[phase]}
                      </Badge>
                      <span className="text-xs text-muted">{r.term?.name}</span>
                    </div>
                    <p className="truncate font-semibold">{r.title}</p>
                  </div>
                  <p className="text-sm text-muted tabular-nums">
                    {formatDateTime(r.starts_at)} ~ {formatDateTime(r.ends_at)}
                  </p>
                  {isExecutive && (
                    <p className="w-20 text-right text-sm font-semibold tabular-nums">
                      지원 {r.recruitment_applications[0]?.count ?? 0}건
                    </p>
                  )}
                  <Icon name="arrow-right" />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
