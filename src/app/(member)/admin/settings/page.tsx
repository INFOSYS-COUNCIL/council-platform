import type { Metadata } from "next";
import { ActionForm } from "@/components/ui/action-form";
import { Fold, FoldList } from "@/components/ui/fold";
import { TextField } from "@/components/ui/form-field";
import { PageHeader } from "@/components/ui/page-header";
import { ADMIN_ROUTES } from "@/lib/admin/routes";
import { requireMember } from "@/lib/auth/session";
import { getCouncilProfile } from "@/lib/site";
import { saveCouncilName, saveTaskDueSoon } from "./actions";
import { BrandForm } from "./brand-form";
import { LogoForm } from "./logo-form";
import { PageSuspense } from "@/components/ui/page-suspense";

export const metadata: Metadata = { title: "학생회 설정" };

const ROUTE = ADMIN_ROUTES.settings;

export default function SettingsPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        icon="palette"
        title="학생회 설정"
        description="학생회 정보, 사이트 디자인과 업무 기준을 관리합니다."
      />
      <PageSuspense fallback={<p role="status">불러오는 중…</p>}>
        <SettingsForm />
      </PageSuspense>
    </div>
  );
}

async function SettingsForm() {
  await requireMember(ROUTE.href, ROUTE.roles);
  const {
    name,
    generation,
    dueSoonDays,
    brandColor,
    backgroundColor,
    sidebarColor,
    logoUrl,
  } = await getCouncilProfile();
  return (
    <div className="max-w-3xl">
      <FoldList>
      <Fold title="사이트 디자인" summary={`대표 색상 ${brandColor}`}>
        <BrandForm
          initialColor={brandColor}
          initialBackground={backgroundColor}
          initialSidebar={sidebarColor}
        />
      </Fold>
      <Fold title="학생회 프로필 사진" summary={logoUrl ? "등록됨" : "없음"}>
        <LogoForm logoUrl={logoUrl} />
      </Fold>
      <Fold title="학생회 정보" summary={generation ? `${name} · 제${generation}대` : name}>
        <ActionForm
          action={saveCouncilName}
          submitLabel="이름 저장"
          className="max-w-md space-y-2"
        >
          <TextField
            label="학생회 이름"
            name="council_name"
            required
            maxLength={30}
            defaultValue={name}
            hint="예: 가온"
          />
          <div className="space-y-2">
            <p className="text-sm font-medium">기수</p>
            <p className="text-base">{generation ? `제${generation}대` : "표시 안 함"}</p>
            <p className="text-xs text-zinc-600 dark:text-zinc-400">기수는 기수 관리에서 다음 기수로 넘길 때 함께 바뀝니다.</p>
          </div>
        </ActionForm>
      </Fold>
      <Fold title="업무 기준" summary={`마감 ${dueSoonDays}일 전부터 임박`}>
        <ActionForm action={saveTaskDueSoon} submitLabel="마감 임박 기준 저장">
          <TextField
            label="마감 임박 기준 (일 전)"
            name="task_due_soon_days"
            type="number"
            min={0}
            max={365}
            step={1}
            required
            defaultValue={dueSoonDays}
            hint="0~365일. 마감일까지 남은 날짜가 이 값 이하인 업무와 마감이 지난 업무를 목록 위에 모읍니다. 0일이면 마감 당일부터 표시합니다."
          />
        </ActionForm>
      </Fold>
      </FoldList>
    </div>
  );
}
