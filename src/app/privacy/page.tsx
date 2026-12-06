import type { Metadata } from "next";
import { Suspense } from "react";
import { SecondaryLinkButton } from "@/components/ui/link-button";
import { PRIVACY_VERSION } from "@/lib/auth/private-info";
import { getCouncilName } from "@/lib/site";

export const metadata: Metadata = { title: "개인정보처리방침" };

// 로그인 전에도 볼 수 있다(proxy 예외). 동의 문구(PRIVACY_VERSION)를 바꾸면 이 내용도 함께 고친다.
const ROWS = [
  ["수집 항목", "학교 Google 계정 이메일, 이름, 학번, 휴대전화 번호"],
  [
    "수집·이용 목적",
    "로그인과 본인 확인, 학생회 연락(건의 처리 결과 안내, 행사 안내)",
  ],
  [
    "볼 수 있는 사람",
    "이메일·이름: 본인과 학생회 구성원. 학번·전화번호: 본인과 현재 기수 회장단. 학생회 모집에 지원하면 지원한 국의 국장과 회장단이 지정한 지원서 열람자도 지원서에서 볼 수 있습니다.",
  ],
  [
    "보관 기간",
    "계정을 삭제할 때까지. 삭제하면 학번·전화번호도 함께 지웁니다.",
  ],
  [
    "동의를 거부할 권리",
    "동의하지 않을 수 있으며, 이 경우 사이트를 이용할 수 없습니다.",
  ],
  [
    "열람·정정·삭제",
    "내 계정에서 볼 수 있고 전화번호는 직접 고칠 수 있습니다. 이름·학번 정정과 삭제는 학생회 회장단에게 요청합니다.",
  ],
] as const;

export default function PrivacyPage() {
  return (
    <main className="mx-auto w-full max-w-2xl flex-1 space-y-6 px-5 py-10 sm:px-8">
      <h1 className="text-2xl font-semibold tracking-tight">
        <Suspense fallback="학생회">
          <CouncilName />
        </Suspense>{" "}
        개인정보처리방침
      </h1>
      <dl className="divide-y divide-zinc-200 rounded-lg border border-zinc-200 bg-surface dark:divide-zinc-800 dark:border-zinc-800">
        {ROWS.map(([term, detail]) => (
          <div
            key={term}
            className="grid gap-1 p-4 sm:grid-cols-[9rem_1fr] sm:gap-4"
          >
            <dt className="font-semibold">{term}</dt>
            <dd className="text-sm leading-relaxed">{detail}</dd>
          </div>
        ))}
      </dl>
      <p className="text-sm text-muted">시행일 {PRIVACY_VERSION}</p>
      {/* 로그인 화면·하단 링크 등 어디서 왔든 갈 수 있는 곳으로 돌려보낸다(정보 입력 전이면 홈이 다시 입력 화면으로 보낸다) */}
      <SecondaryLinkButton href="/">← 홈으로</SecondaryLinkButton>
    </main>
  );
}

async function CouncilName() {
  return <>{await getCouncilName()}</>;
}
