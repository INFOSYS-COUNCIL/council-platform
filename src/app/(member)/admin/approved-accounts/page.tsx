import type { Metadata } from "next";
import { SecondaryLinkButton } from "@/components/ui/link-button";
import { PageHeader } from "@/components/ui/page-header";
import { ADMIN_ROUTES } from "@/lib/admin/routes";
import { APPROVED_ACCOUNTS_INTRO, ApprovedAccountsContent } from "./content";
import { PageSuspense } from "@/components/ui/page-suspense";

export const metadata: Metadata = {
  title: "학생회 등록",
};

// 보통은 학생회 명단의 "직접 등록" 창으로 연다. 이 주소는 바로 들어온 경우를 위해 남겨 둔다
export default function ApprovedAccountsPage() {
  return (
    <div className="min-w-0 space-y-6">
      <PageHeader
        icon="user"
        title="학생회 등록"
        description={APPROVED_ACCOUNTS_INTRO}
        actions={
          <SecondaryLinkButton
            href={ADMIN_ROUTES.members.href}
            icon="arrow-left"
          >
            학생회 명단
          </SecondaryLinkButton>
        }
      />
      <PageSuspense fallback={<p role="status">불러오는 중…</p>}>
        <ApprovedAccountsContent />
      </PageSuspense>
    </div>
  );
}
