import type { Metadata } from "next";
import { Alert } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/detail";
import { PageHeader } from "@/components/ui/page-header";
import { getCurrentUserId, requireMember } from "@/lib/auth/session";
import { isoToSeoulLocal } from "@/lib/dates";
import { isMeetingCategory, MEETING_CREATE_ROLES } from "@/lib/meetings/labels";
import {
  departmentSelectOptions,
  getTermOrgOptions,
  memberSelectOptions,
} from "@/lib/org/options";
import { createClient } from "@/lib/supabase/server";
import { NewMeetingForm } from "./new-meeting-form";
import { PageSuspense } from "@/components/ui/page-suspense";

export const metadata: Metadata = {
  title: "회의록 만들기",
};

export default function NewMeetingPage(props: PageProps<"/meetings/new">) {
  return (
    <div className="space-y-6">
      <PageHeader icon="doc" title="회의록 만들기" />
      <PageSuspense fallback={<Skeleton />}>
        <NewMeetingContent searchParams={props.searchParams} />
      </PageSuspense>
    </div>
  );
}

async function NewMeetingContent({ searchParams }: { searchParams: PageProps<"/meetings/new">["searchParams"] }) {
  const { category } = await searchParams; // 보던 구분을 미리 골라 둔다
  const membership = await requireMember("/meetings/new", MEETING_CREATE_ROLES);
  const me = (await getCurrentUserId())!;
  const supabase = await createClient();
  const [org, templates] = await Promise.all([
    getTermOrgOptions(membership.termId),
    supabase
      .from("meeting_templates")
      .select("id, name")
      .eq("term_id", membership.termId)
      .eq("is_active", true)
      .order("name"),
  ]);
  if (templates.error)
    return <Alert>불러오지 못했습니다. 새로고침해 주세요.</Alert>;

  return (
    <NewMeetingForm
      me={me}
      category={isMeetingCategory(category) ? category : "COUNCIL"}
      defaultMeetingAt={
        isoToSeoulLocal(new Date().toISOString()).slice(0, 14) + "00"
      }
      members={memberSelectOptions(org.members)}
      // 회장단은 지정하지 않아도 편집할 수 있어 편집자 후보에서 뺀다(QA 3차)
      editorCandidates={org.members.filter((m) => m.role !== "EXECUTIVE")}
      departments={departmentSelectOptions(org.departments)}
      templates={templates.data.map((t) => ({ value: t.id, label: t.name }))}
    />
  );
}
