import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { PrivateInfoForm } from "@/components/account/private-info-form";
import { CouncilLogo } from "@/components/ui/council-logo";
import { homePathFor } from "@/lib/auth/home";
import { safeNextPath } from "@/lib/auth/redirect";
import { getMyPrivateInfo } from "@/lib/auth/private-info";
import { getRealMembership, requireUser } from "@/lib/auth/session";
import { getCouncilProfile } from "@/lib/site";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "정보 입력" };

// 처음 로그인(또는 동의 문구가 바뀐 뒤)에 이름·학번·전화번호를 넣고 동의하는 화면.
// 다 채우기 전에는 학생·학생회 화면 어디로 가도 이리로 온다(각 화면 틀이 검사).
export default function WelcomePage(props: PageProps<"/welcome">) {
  return (
    <main className="relative isolate flex min-h-screen flex-1 flex-col">
      <div
        aria-hidden="true"
        className="brand-gradient absolute inset-0 -z-10 opacity-10"
      />
      <div className="flex flex-1 items-center justify-center px-4 py-6">
        <div className="workspace-panel w-full rounded-2xl! max-w-md space-y-6 p-6">
          <Suspense fallback={<p role="status">불러오는 중…</p>}>
            <WelcomeContent searchParams={props.searchParams} />
          </Suspense>
        </div>
      </div>
    </main>
  );
}

async function WelcomeContent({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const userId = await requireUser("/welcome");
  const rawNext = (await searchParams).next;
  const next = safeNextPath(typeof rawNext === "string" ? rawNext : "", "");
  const info = await getMyPrivateInfo();
  if (info && info !== "missing")
    redirect(next || homePathFor(!!(await getRealMembership())));
  const supabase = await createClient();
  // 동의 문구가 바뀌어 다시 온 사람은 전에 적은 정보를 그대로 보여 준다
  const [{ data: profile }, { data: saved }, { name, logoUrl }] = await Promise.all([
    supabase
      .from("profiles")
      .select("display_name")
      .eq("id", userId)
      .maybeSingle(),
    supabase
      .from("profile_private")
      .select("student_no, phone")
      .eq("user_id", userId)
      .maybeSingle(),
    getCouncilProfile(),
  ]);
  return (
    <>
      <div className="space-y-2">
        <CouncilLogo src={logoUrl} size={44} />
        <h1 className="text-xl font-semibold tracking-tight">
          {name}에 오신 것을 환영합니다
        </h1>
        <p className="text-sm text-muted">
          {saved
            ? "개인정보처리방침이 바뀌었습니다. 내용을 확인하고 다시 동의해 주세요."
            : "처음 한 번만 이름과 학번을 입력해 주세요."}
        </p>
      </div>
      <PrivateInfoForm
        welcome
        next={next}
        initial={{
          name: profile?.display_name ?? "",
          studentNo: saved?.student_no ?? "",
          phone: saved?.phone ?? "",
          consented: false,
        }}
      />
    </>
  );
}
