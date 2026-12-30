import type { Metadata } from "next";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { ThemePicker } from "@/components/ui/theme-picker";
import { PrivateInfoForm } from "@/components/account/private-info-form";
import { getMyPrivateInfo } from "@/lib/auth/private-info";
import { requireUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { PageSuspense } from "@/components/ui/page-suspense";

export const metadata: Metadata = {
  title: "내 계정",
};

const ROLE_LABELS = {
  EXECUTIVE: "회장단",
  DIRECTOR: "국장",
  MEMBER: "국원",
} as const;

export default function MePage() {
  return (
    <div className="max-w-xl space-y-6">
      <PageHeader icon="user" title="내 계정" />
      <PageSuspense fallback={<p>계정 정보를 불러오는 중…</p>}>
        <AccountDetails />
      </PageSuspense>
    </div>
  );
}

async function AccountDetails() {
  const userId = await requireUser("/me");
  const supabase = await createClient();

  const [profileResult, membershipResult, privateInfo] = await Promise.all([
    supabase
      .from("profiles")
      .select("email, display_name")
      .eq("id", userId)
      .single(),
    supabase
      .from("memberships")
      .select(
        "id, role, term:terms(name), department:departments(name), position:positions(name)",
      )
      .eq("user_id", userId)
      .eq("is_active", true),
    getMyPrivateInfo(),
  ]);
  const info = privateInfo && privateInfo !== "missing" ? privateInfo : null;

  if (profileResult.error || membershipResult.error) {
    return <Alert>계정 정보를 불러오지 못했습니다. 새로고침해 주세요.</Alert>;
  }

  const profile = profileResult.data;
  const memberships = membershipResult.data;

  return (
    <div className="space-y-6">
      {/* 이름·학번·전화번호: 이름·학번은 처음 넣은 뒤 잠기고 전화번호만 고친다. 학번·전화번호는 본인과 회장단만 본다 */}
      <section className="space-y-2 rounded-xl border border-zinc-200 bg-surface p-4 dark:border-zinc-800">
        <h2 className="text-lg font-semibold">내 정보</h2>
        <PrivateInfoForm
          welcome={false}
          initial={{
            name: profile.display_name ?? "",
            studentNo: info?.studentNo ?? "",
            phone: info?.phone ?? "",
            consented: !!info,
          }}
        />
      </section>

      <dl className="space-y-4 rounded-xl border border-zinc-200 bg-surface p-4 dark:border-zinc-800">
        <div className="space-y-2">
          <dt className="text-sm font-medium text-zinc-600 dark:text-zinc-400">
            이메일
          </dt>
          <dd className="break-all">{profile.email}</dd>
        </div>
      </dl>

      <ThemePicker />

      <section className="space-y-2">
        <h2 className="text-lg font-semibold">학생회 소속</h2>
        {memberships.length === 0 ? (
          <p>
            학생회 구성원으로 등록되어 있지 않아 일반 학생으로 로그인했습니다.
            구성원이라면 회장단이나 소속 국장에게 승인 등록을 요청하세요.
          </p>
        ) : (
          <ul className="space-y-2">
            {memberships.map((m) => (
              <li key={m.id}>
                {m.term?.name} · {ROLE_LABELS[m.role]}
                {m.department ? ` · ${m.department.name}` : ""}
                {m.position ? ` · ${m.position.name}` : ""}
              </li>
            ))}
          </ul>
        )}
      </section>

      <form action="/auth/signout" method="post">
        <Button type="submit" variant="secondary">
          로그아웃
        </Button>
      </form>
    </div>
  );
}
