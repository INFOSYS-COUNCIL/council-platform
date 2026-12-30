import type { Metadata } from "next";
import Link from "next/link";
import { Alert } from "@/components/ui/alert";
import { ActionForm } from "@/components/ui/action-form";
import { Button } from "@/components/ui/button";
import { DialogButton } from "@/components/ui/dialog-button";
import { FOCUS_RING } from "@/components/ui/link-button";
import { PageHeader } from "@/components/ui/page-header";
import { ThemePicker } from "@/components/ui/theme-picker";
import { PrivateInfoForm } from "@/components/account/private-info-form";
import { getMyPrivateInfo } from "@/lib/auth/private-info";
import { requireUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { PageSuspense } from "@/components/ui/page-suspense";
import { deleteMyAccount } from "./actions";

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

      <section className="space-y-2">
        <h2 className="text-lg font-semibold">계정 삭제</h2>
        {memberships.length > 0 ? (
          <p className="text-sm text-muted">
            학생회 활동 중에는 계정을 삭제할 수 없습니다. 회장단이 소속을 종료한
            뒤 삭제할 수 있습니다.
          </p>
        ) : (
          <DialogButton label="계정 삭제" icon="trash" title="계정을 삭제할까요?">
            <ul className="list-disc space-y-2 pl-6 text-sm">
              <li>이메일·이름·학번·전화번호와 제출한 지원서를 바로 지웁니다.</li>
              <li>
                내가 쓴 건의와 학생회 기록은 작성자를 알 수 없게 바뀌어 남고,
                답변을 확인할 수 없게 됩니다.
              </li>
              <li>되돌릴 수 없습니다. 다시 로그인하면 새 계정이 만들어집니다.</li>
            </ul>
            <ActionForm action={deleteMyAccount} submitLabel="계정 삭제" pendingLabel="삭제 중…">
              <label className="flex items-start gap-2 text-sm font-medium">
                <input type="checkbox" required />
                되돌릴 수 없다는 것을 확인했습니다.
              </label>
            </ActionForm>
          </DialogButton>
        )}
      </section>

      <Link
        href="/privacy"
        className={`inline-flex min-h-12 items-center text-sm text-muted underline ${FOCUS_RING}`}
      >
        개인정보처리방침
      </Link>
    </div>
  );
}
