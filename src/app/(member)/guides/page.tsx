import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ActionForm } from "@/components/ui/action-form";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Section, Skeleton } from "@/components/ui/detail";
import { DialogButton } from "@/components/ui/dialog-button";
import { TextField } from "@/components/ui/form-field";
import { FOCUS_RING } from "@/components/ui/link-button";
import { PageHeader } from "@/components/ui/page-header";
import { requireMember } from "@/lib/auth/session";
import { getTermOrgOptions } from "@/lib/org/options";
import { createClient } from "@/lib/supabase/server";
import { ManageMenu } from "@/components/ui/manage-menu";
import { deletePage } from "../pages/actions";
import { createCouncilGuide, createGuide } from "./actions";

export const metadata: Metadata = {
  title: "가이드라인",
};

// 업무 공간 > 가이드라인(4차 사용 피드백. 처음 이름은 "국별 업무 자료 및 가이드라인").
// 노션의 국별 가이드 페이지처럼, 국마다 "이 업무는 이렇게 한다" 페이지를 모아 둔다. 신입 부원이 자기 국 가이드를 읽고 업무를 처리한다.
// 맨 위 "학생회 전체"는 국과 상관없는 가이드(회장단이 쓴다).
// 가이드는 기록 > 페이지와 같은 편집기를 쓴다. 학생회 전체가 읽고, 회장단·그 국 국장·만든 사람이 쓴다(DB가 검사).
export default function GuidesPage() {
  return (
    <div className="space-y-6">
      <PageHeader icon="book" title="가이드라인" />
      <Suspense fallback={<Skeleton />}>
        <GuidesContent />
      </Suspense>
    </div>
  );
}

async function GuidesContent() {
  const membership = await requireMember("/guides");
  const supabase = await createClient();
  const [{ data, error }, org] = await Promise.all([
    supabase
      .from("meeting_minutes")
      .select("id, title, tags, guide_department_id, is_council_guide")
      .eq("term_id", membership.termId)
      .or("guide_department_id.not.is.null,is_council_guide.eq.true")
      .order("title"),
    getTermOrgOptions(membership.termId),
  ]);
  if (error) return <Alert>불러오지 못했습니다. 새로고침해 주세요.</Alert>;

  // 내 국을 맨 위에
  const departments = [...org.departments].sort(
    (a, b) =>
      Number(b.id === membership.departmentId) -
      Number(a.id === membership.departmentId),
  );
  const canWrite = (deptId: string) =>
    membership.role === "EXECUTIVE" ||
    (membership.role === "DIRECTOR" && membership.departmentId === deptId);

  // 맨 위에 학생회 전체 가이드(회장단이 쓴다), 그 아래 국별
  const sections = [
    {
      key: "council",
      title: "학생회 전체",
      guides: data.filter((g) => g.is_council_guide),
      writable: membership.role === "EXECUTIVE",
      action: createCouncilGuide,
      departmentId: null as string | null,
    },
    ...departments.map((d) => ({
      key: d.id,
      title: d.id === membership.departmentId ? `${d.name} (내 국)` : d.name,
      guides: data.filter((g) => g.guide_department_id === d.id),
      writable: canWrite(d.id),
      action: createGuide,
      departmentId: d.id as string | null,
    })),
  ];

  return (
    <div className="space-y-8">
      {sections.map(({ key, title, guides, writable, action, departmentId }) => {
        return (
          <Section
            key={key}
            title={title}
            action={
              writable && (
                <DialogButton label="+ 가이드라인 추가">
                  <ActionForm action={action} submitLabel="만들고 쓰기">
                    {departmentId && <input type="hidden" name="department_id" value={departmentId} />}
                    <TextField
                      label="제목"
                      name="title"
                      required
                      maxLength={100}
                      hint="예: 개강총회 공지글 쓰는 법"
                    />
                    <TextField
                      label="태그"
                      name="tags"
                      hint="행사 이름 등을 쉼표로 나눠 적습니다. 예: 개강총회, 공지"
                    />
                  </ActionForm>
                </DialogButton>
              )
            }
          >
            {guides.length === 0 ? (
              <p className="text-sm text-zinc-600 dark:text-zinc-400">
                아직 가이드라인이 없습니다.
              </p>
            ) : (
              /* 페이지 목록과 같은 모양: 한 줄씩, 제목·태그, 오른쪽 ⋯ 관리(일시는 넣지 않는다) */
              <ul className="divide-y divide-zinc-200 rounded-md border border-zinc-200 bg-surface dark:divide-zinc-800 dark:border-zinc-800 dark:bg-zinc-900">
                {guides.map((g) => (
                  <li key={g.id} className="flex items-center gap-2 pr-2">
                    <Link
                      href={`/pages/${g.id}`}
                      className={`flex min-w-0 flex-1 flex-col gap-1 p-4 hover:bg-coral-50 dark:hover:bg-zinc-800 ${FOCUS_RING}`}
                    >
                      <span className="truncate font-semibold">{g.title}</span>
                      {g.tags.length > 0 && (
                        <span className="flex flex-wrap items-center gap-1.5">
                          {g.tags.map((t) => (
                            <Badge key={t} tone="muted">{`#${t}`}</Badge>
                          ))}
                        </span>
                      )}
                    </Link>
                    {writable && (
                      <ManageMenu
                        title="가이드라인 관리"
                        subtitle={g.title}
                        items={[
                          {
                            key: "delete",
                            label: "삭제",
                            danger: true,
                            content: (
                              <ActionForm
                                action={deletePage}
                                submitLabel="삭제"
                              >
                                <input
                                  type="hidden"
                                  name="page_id"
                                  value={g.id}
                                />
                                <input
                                  type="hidden"
                                  name="back"
                                  value="/guides"
                                />
                                <p className="text-sm">
                                  이 가이드라인을 삭제합니다. 되돌릴 수 없습니다.
                                </p>
                              </ActionForm>
                            ),
                          },
                        ]}
                      />
                    )}
                  </li>
                ))}
              </ul>
            )}
          </Section>
        );
      })}
    </div>
  );
}
