import type { Metadata } from "next";
import { Skeleton } from "@/components/ui/detail";
import { PageHeader } from "@/components/ui/page-header";
import { requireMember } from "@/lib/auth/session";
import {
  departmentSelectOptions,
  getTermOrgOptions,
  memberSelectOptions,
} from "@/lib/org/options";
import { NewPageForm } from "./new-page-form";
import { PageSuspense } from "@/components/ui/page-suspense";

export const metadata: Metadata = {
  title: "페이지 만들기",
};

// 국원을 포함한 학생회 구성원 누구나 만든다(2차 QA)
export default function NewPagePage() {
  return (
    <div className="space-y-6">
      <PageHeader icon="book" title="페이지 만들기" />
      <PageSuspense fallback={<Skeleton />}>
        <NewPageContent />
      </PageSuspense>
    </div>
  );
}

async function NewPageContent() {
  const membership = await requireMember("/pages/new");
  const org = await getTermOrgOptions(membership.termId);
  return (
    <NewPageForm
      departments={departmentSelectOptions(org.departments)}
      members={memberSelectOptions(org.members)}
    />
  );
}
